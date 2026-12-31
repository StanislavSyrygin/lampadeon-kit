#!/usr/bin/env node
// What a task took: the model, the reasoning level, the tokens and the active
// time, since `pace.mjs start <task>`. Read from the session records that
// Claude Code and Codex keep on this computer; only counts and names come out,
// never text. Prints { run, line }: `run` goes to the tracker's pool_submit,
// `line` to the pull request. Nothing here is sent anywhere.
import { createReadStream, existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { isAbsolute, join, relative, sep } from 'node:path';
import { createInterface } from 'node:readline';
import { currentTool } from './usage.mjs';

const LEDGER = join(process.env.LAMPADEON_HOME || join(homedir(), '.lampadeon'), 'ledger.jsonl');
const PAUSE = 10 * 60_000; // a longer silence is not work
const FIELDS = [['input_tokens', 'input'], ['cache_write_tokens', 'cache write'], ['cache_read_tokens', 'cache read'], ['output_tokens', 'output']];

const parse = (line) => { try { return JSON.parse(line); } catch { return null; } };

/** When the task was last started here, in ms, or null. */
function startOf(task) {
  if (!existsSync(LEDGER)) return null;
  const starts = readFileSync(LEDGER, 'utf8').split('\n').map(parse).filter((e) => e?.event === 'start' && e.task === task);
  return starts.length ? Date.parse(starts.at(-1).at) : null;
}

/** The .jsonl files under a folder that were written to since then. */
function records(folder, since) {
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);
    if (entry.isDirectory()) return records(path, since);
    return entry.name.endsWith('.jsonl') && statSync(path).mtimeMs >= since ? [path] : [];
  });
}

async function* rows(file) {
  for await (const line of createInterface({ input: createReadStream(file), crlfDelay: Infinity })) {
    const row = parse(line);
    if (row) yield row;
  }
}

/** Claude Code: this session, and any other on the task's branch; subagents included. */
async function readClaude(task, since) {
  const root = join(process.env.CLAUDE_CONFIG_DIR || join(homedir(), '.claude'), 'projects');
  const session = process.env.CLAUDE_CODE_SESSION_ID;
  const times = [];
  const answers = new Map(); // by message id: one answer is written as several rows, and a resumed session repeats it
  for (const file of records(root, since)) {
    for await (const row of rows(file)) {
      const at = Date.parse(row.timestamp ?? '');
      if (!(at >= since) || !((session && row.sessionId === session) || row.gitBranch === `lampadeon/${task}`)) continue;
      times.push(at);
      const { id, model, usage } = row.message ?? {};
      if (row.type !== 'assistant' || !usage || !model || model === '<synthetic>') continue;
      const seen = answers.get(id) ?? { model, main: !row.isSidechain, tokens: {} };
      const now = {
        input_tokens: usage.input_tokens,
        cache_write_tokens: usage.cache_creation_input_tokens,
        cache_read_tokens: usage.cache_read_input_tokens,
        output_tokens: usage.output_tokens,
      };
      for (const [field] of FIELDS) seen.tokens[field] = Math.max(seen.tokens[field] ?? 0, now[field] ?? 0);
      answers.set(id, seen);
    }
  }
  // The level is known only for the conversation itself, as it is now.
  const effort = process.env.CLAUDE_EFFORT;
  return { tool: 'claude-code', times, uses: [...answers.values()].map((a) => ({ ...a, effort: a.main ? effort : undefined })) };
}

/** Whether `inner` is the folder `outer` or lies in it. */
const within = (inner, outer) => {
  const way = relative(outer, inner); // ignores the case on Windows
  return way === '' || !(way === '..' || way.startsWith(`..${sep}`) || isAbsolute(way));
};

/** Codex: the sessions opened in this folder or above it; the task's clone may lie inside. */
async function readCodex(task, since) {
  const times = [];
  const uses = [];
  for (const file of records(join(process.env.CODEX_HOME || join(homedir(), '.codex'), 'sessions'), since)) {
    let model; let effort; let before = '';
    let here = false;
    for await (const { type, timestamp, payload } of rows(file)) {
      if (type === 'session_meta' && !here) {
        if (!payload?.cwd || !within(process.cwd(), payload.cwd)) break;
        here = true;
      }
      if (type === 'turn_context') ({ model, effort } = payload ?? {});
      const at = Date.parse(timestamp ?? '');
      const usage = type === 'event_msg' && payload?.type === 'token_count' ? payload.info : null;
      // The same count may be written twice.
      const total = JSON.stringify(usage?.total_token_usage);
      const repeated = usage && total === before;
      if (usage) before = total;
      if (!here || !(at >= since)) continue;
      times.push(at);
      const last = usage?.last_token_usage;
      if (!last || repeated || !model) continue;
      const cached = last.cached_input_tokens ?? 0;
      uses.push({ model, effort, main: true, tokens: { input_tokens: Math.max(0, last.input_tokens - cached), cache_read_tokens: cached, output_tokens: last.output_tokens } });
    }
  }
  return { tool: 'codex', times, uses };
}

/** Sums by model and level, the main one first: the conversation before subagents, then by output. */
function byModel(uses) {
  const groups = new Map();
  for (const { model, effort, main, tokens } of uses) {
    const key = JSON.stringify([model, effort]);
    const group = groups.get(key) ?? { main: false, sum: { model, ...(effort && { effort }) } };
    group.main ||= main;
    for (const [field, n] of Object.entries(tokens)) group.sum[field] = (group.sum[field] ?? 0) + n;
    groups.set(key, group);
  }
  return [...groups.values()].sort((a, b) => b.main - a.main || b.sum.output_tokens - a.sum.output_tokens).map((g) => g.sum).slice(0, 10);
}

/** Minutes between the first and the last record, pauses left out. */
function activeMinutes(times, since) {
  const sorted = [since, ...times].sort((a, b) => a - b);
  const ms = sorted.slice(1).reduce((sum, at, i) => sum + (at - sorted[i] <= PAUSE ? at - sorted[i] : 0), 0);
  return Math.ceil(ms / 60_000);
}

const short = (n) => (n < 1000 ? String(n) : n < 999_500 ? `${Math.round(n / 1000)}k` : `${(n / 1e6).toFixed(1)}M`);

/** The run in one line, as the tracker writes it too. */
function lineOf(run) {
  const tokens = FIELDS.flatMap(([field, label]) => {
    const known = run.models.filter((m) => m[field] !== undefined);
    return known.length ? [`${label} ${short(known.reduce((sum, m) => sum + m[field], 0))}`] : [];
  });
  const models = run.models.map((m) => (m.effort ? `${m.model} (${m.effort})` : m.model)).join(', ');
  return `AI run: ${[run.tool, models, `tokens: ${tokens.join(', ')}`, `${run.active_minutes} min active`].join(' · ')}`;
}

async function stats(task) {
  const since = startOf(task);
  if (since === null) return { run: null, reason: `${task} was not started here` };
  const { tool, times, uses } = await (currentTool() === 'claude' ? readClaude : readCodex)(task, since);
  const models = byModel(uses);
  if (!models.length) return { run: null, reason: 'No session records found' };
  const run = { tool, active_minutes: activeMinutes(times, since), models };
  return { run, line: lineOf(run) };
}

const [task, ...rest] = process.argv.slice(2);
if (!/^[\w-]+$/.test(task ?? '') || rest.length) {
  console.error('Usage: stats.mjs <task>');
  process.exitCode = 2;
} else {
  console.log(JSON.stringify(await stats(task), null, 2));
}
