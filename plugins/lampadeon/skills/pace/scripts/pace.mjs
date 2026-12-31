#!/usr/bin/env node
// Lampadeon's local memory: the volunteer's settings, and how much of the
// weekly limit each task used. Everything stays in ~/.lampadeon on this
// computer; nothing here is sent anywhere.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { STRATEGIES, WEEK, decide, round, typicalCost } from './rules.mjs';
import { READERS, claudeSignedOut, currentTool } from './usage.mjs';

const HOME = process.env.LAMPADEON_HOME || join(homedir(), '.lampadeon');
const CONFIG = join(HOME, 'config.json');
const LEDGER = join(HOME, 'ledger.jsonl');

const HELP = `Usage:
  pace.mjs config [name=value ...]   show or change the settings
  pace.mjs check [usage options]     may a Lampadeon task start now?
  pace.mjs auto                      may an unattended run start now?
  pace.mjs start <task> [usage options]
  pace.mjs finish <task> [usage options]
  pace.mjs drop <task> [usage options]

Settings: strategy=${Object.keys(STRATEGIES).join('|')}  share=1..100|default
          handin=auto|ask  auto=on|off

Usage options, when the plan's usage cannot be read automatically:
  --used <percent> --resets <date and time>  the weekly limit
  --session <percent>                        the 5-hour window
  --model <name>                             count only this model's own weekly limit
  --tool claude|codex                        whose limits to read; found by itself
`;

class UserError extends Error {}

const SETTINGS = {
  strategy: (v) => {
    if (!Object.hasOwn(STRATEGIES, v)) throw new UserError(`strategy is one of: ${Object.keys(STRATEGIES).join(', ')}`);
    return v;
  },
  share: (v) => (v === 'default' ? null : percent(v, 'share', 1)),
  handin: (v) => {
    if (!['auto', 'ask'].includes(v)) throw new UserError('handin is auto or ask');
    return v;
  },
  auto: (v) => {
    if (!['on', 'off'].includes(v)) throw new UserError('auto is on or off');
    return v;
  },
};

function word(v, name) {
  if (!/^[\w-]+$/.test(v)) throw new UserError(`${name} is one word: letters, digits, - and _`);
  return v;
}

function percent(v, name, min = 0) {
  const n = Number(String(v).replace(/%$/, ''));
  if (String(v).trim() === '' || !(n >= min && n <= 100)) throw new UserError(`${name} is a number from ${min} to 100`);
  return n;
}

function readConfig() {
  const defaults = { strategy: 'cautious', share: null, handin: null, auto: 'off' };
  if (!existsSync(CONFIG)) return { ...defaults, configured: false };
  try {
    return { ...defaults, ...JSON.parse(readFileSync(CONFIG, 'utf8')), configured: true };
  } catch {
    throw new UserError(`${CONFIG} is not valid JSON. Fix or delete it.`);
  }
}

function config(pairs) {
  const { configured, ...current } = readConfig();
  for (const pair of pairs) {
    const [, name, value] = /^(\w+)=(.*)$/.exec(pair) ?? [];
    if (!Object.hasOwn(SETTINGS, name ?? '')) throw new UserError(`Unknown setting: ${pair}`);
    current[name] = SETTINGS[name](value);
  }
  if (pairs.length) {
    mkdirSync(HOME, { recursive: true });
    writeFileSync(CONFIG, `${JSON.stringify(current, null, 2)}\n`);
  }
  const share = current.share ?? STRATEGIES[current.strategy].share;
  return { ...current, share, configured: configured || pairs.length > 0, file: CONFIG };
}

function readLedger() {
  if (!existsSync(LEDGER)) return [];
  return readFileSync(LEDGER, 'utf8').split('\n').flatMap((line) => {
    try { return line ? [JSON.parse(line)] : []; } catch { return []; }
  });
}

function record(entry) {
  mkdirSync(HOME, { recursive: true });
  appendFileSync(LEDGER, `${JSON.stringify(entry)}\n`);
}

async function usageFrom(options, now) {
  if (options.tool !== undefined && !Object.hasOwn(READERS, options.tool)) throw new UserError(`--tool is one of: ${Object.keys(READERS).join(', ')}`);
  if (options.used === undefined && options.resets === undefined) {
    if (options.session !== undefined) throw new UserError('--session goes with --used and --resets');
    return READERS[options.tool ?? currentTool()](options.model);
  }
  if (options.used === undefined || options.resets === undefined) throw new UserError('--used and --resets go together');
  const resetsAt = Date.parse(options.resets);
  if (Number.isNaN(resetsAt)) throw new UserError('--resets is a date and time, such as 2027-01-11T09:00');
  if (resetsAt <= now || resetsAt > now + WEEK) throw new UserError('--resets has to be within the next 7 days');
  return {
    weekly: [{ name: 'Week, as entered', percent: percent(options.used, 'used'), resetsAt }],
    session: options.session === undefined ? null : { percent: percent(options.session, 'session'), resetsAt: null },
  };
}

// One number to measure a task by: the fullest weekly meter.
function fullest(usage) {
  if (!usage) return { used: null, meter: null, resetsAt: null };
  const m = usage.weekly.reduce((a, b) => (b.percent > a.percent ? b : a));
  return { used: m.percent, meter: m.name, resetsAt: m.resetsAt };
}

const closings = (ledger) => ledger.filter((e) => e.event === 'finish' || e.event === 'drop');

async function check(options, now) {
  const { strategy, share } = config([]);
  const usage = await usageFrom(options, now);
  const done = closings(readLedger());
  const resets = usage?.weekly.map((m) => m.resetsAt).filter(Boolean) ?? [];
  const weekStart = resets.length ? Math.min(...resets) - WEEK : now - WEEK;
  const spent = done.filter((e) => Date.parse(e.at) >= weekStart).reduce((sum, e) => sum + (e.cost ?? 0), 0);
  const cost = typicalCost(done.filter((e) => e.event === 'finish' && e.cost !== null).map((e) => e.cost));
  const result = decide({ strategy, share, usage, spent, cost, now });
  return {
    verdict: result.verdict,
    strategy,
    reasons: result.reasons,
    ...(!usage && (options.tool ?? currentTool()) === 'claude' && claudeSignedOut() && { signed_out: true }),
    next_start: iso(result.next),
    weekly: result.meters.map((m) => ({
      name: m.name,
      used: round(m.percent),
      week_elapsed: round(m.elapsed),
      line: round(m.limit),
      reserve: round(m.reserve),
      resets_at: iso(m.resetsAt),
    })),
    session_used: usage?.session?.percent ?? null,
    lampadeon: { used: round(spent), share, typical_task: round(cost) },
  };
}

const iso = (ms) => (ms ? new Date(ms).toISOString() : null);

function openTask(task) {
  let open = null;
  for (const e of readLedger()) if (e.task === task) open = e.event === 'start' ? e : null;
  return open;
}

/** Unattended runs need the volunteer's switch, and limits read by the script itself. */
async function auto(options, now) {
  if (options.used !== undefined || options.resets !== undefined || options.session !== undefined) {
    throw new UserError('An unattended run reads the limits itself; numbers cannot be typed in');
  }
  const { auto: on, handin } = config([]);
  if (on !== 'on') return { allowed: false, reasons: ['Unattended runs are off.'] };
  const result = await check(options, now);
  return { allowed: result.verdict === 'go', handin: handin ?? 'ask', ...result };
}

// A second start replaces the first: the task went back to the pool when its
// time ran out, and the days in between are not its cost.
async function start(task, options, now) {
  const { used, meter, resetsAt } = fullest(await usageFrom(options, now));
  const entry = { event: 'start', task, at: iso(now), used, meter, resets_at: iso(resetsAt) };
  record(entry);
  return entry;
}

async function close(event, task, options, now) {
  const opened = openTask(task);
  if (!opened) throw new UserError(`${task} was not started here`);
  const usage = await usageFrom(options, now);
  const same = usage?.weekly.find((m) => m.name === opened.meter);
  // The server may report the same reset with slightly different seconds.
  const sameWeek = same?.resetsAt && opened.resets_at && Math.abs(same.resetsAt - Date.parse(opened.resets_at)) < 3600_000;
  const cost = opened.used !== null && sameWeek ? Math.max(0, round(same.percent - opened.used)) : null;
  const entry = { event, task, at: iso(now), used: same?.percent ?? null, cost };
  record(entry);
  return entry;
}

async function main(argv) {
  const { values: options, positionals: [command, ...rest] } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      used: { type: 'string' }, resets: { type: 'string' }, session: { type: 'string' },
      model: { type: 'string' }, tool: { type: 'string' }, help: { type: 'boolean', short: 'h' },
    },
  });
  if (options.help || !command) return HELP;
  const now = Date.now();
  if (command === 'config') return config(rest);
  if (command === 'check') return check(options, now);
  if (command === 'auto') return auto(options, now);
  if (['start', 'finish', 'drop'].includes(command)) {
    if (rest.length !== 1) throw new UserError(`${command} takes one task key`);
    const task = word(rest[0], 'task');
    return command === 'start' ? start(task, options, now) : close(command, task, options, now);
  }
  throw new UserError(`Unknown command: ${command}\n\n${HELP}`);
}

try {
  const out = await main(process.argv.slice(2));
  console.log(typeof out === 'string' ? out : JSON.stringify(out, null, 2));
} catch (error) {
  if (!(error instanceof UserError) && !String(error.code).startsWith('ERR_PARSE_ARGS')) throw error;
  console.error(error.message);
  process.exitCode = 2;
}
