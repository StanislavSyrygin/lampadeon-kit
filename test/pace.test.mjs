// The command line, in a temporary home and with a stand-in for Claude Code.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { beforeEach, afterEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../plugins/lampadeon/skills/pace/scripts/pace.mjs', import.meta.url));
const DAY = 24 * 3600_000;
const resets = new Date(Date.now() + 3.5 * DAY).toISOString();
let home;

beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'lampadeon kit-')); });
afterEach(() => rmSync(home, { recursive: true, force: true }));

function pace(args, claude = join(home, 'missing'), env = {}) {
  const run = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8', env: { ...process.env, LAMPADEON_HOME: home, CLAUDECODE: '1', CLAUDE_CODE_EXECPATH: claude, ...env },
  });
  return { status: run.status, error: run.stderr, out: run.status === 0 ? JSON.parse(run.stdout) : null };
}
const typed = (used) => ['--used', String(used), '--resets', resets];

test('settings start cautious and are remembered', () => {
  assert.equal(pace(['config']).out.configured, false);
  assert.equal(pace(['config', 'strategy=even']).out.share, 20);
  const { out } = pace(['config', 'share=15']);
  assert.deepEqual([out.strategy, out.share, out.configured], ['even', 15, true]);
  assert.equal(pace(['config', 'share=default']).out.share, 20);
});

test('a wrong setting or number is refused', () => {
  for (const args of [
    ['config', 'strategy=fast'], ['config', 'share=0'], ['config', 'toString=1'], ['nothing'],
    ['check', '--used', '140', '--resets', resets], ['check', '--used', '10'],
    ['check', '--used', '10', '--resets', '2020-01-01'], ['check', '--unknown'], ['check', '--tool', 'other'],
  ]) assert.equal(pace(args).status, 2, args.join(' '));
});

test('without the AI tool the verdict is unknown', () => {
  assert.equal(pace(['check']).out.verdict, 'unknown');
  assert.equal(pace(['check', '--tool', 'codex'], undefined, { LAMPADEON_CODEX: join(home, 'missing') }).out.verdict, 'unknown');
});

test('a finished task is measured and counts towards the share', () => {
  assert.equal(pace(['check', ...typed(20)]).out.verdict, 'go');
  pace(['start', 't1', ...typed(20)]);
  assert.equal(pace(['finish', 't1', ...typed(28)]).out.cost, 8);
  const { out } = pace(['check', ...typed(28)]);
  assert.deepEqual(out.lampadeon, { used: 8, share: 10, typical_task: 8 });
  assert.equal(out.verdict, 'wait');
  assert.equal(pace(['finish', 't1', ...typed(28)]).status, 2);
});

test('a task that spans a reset has no measured cost', () => {
  pace(['start', 't1', ...typed(90)]);
  const later = new Date(Date.now() + 6.9 * DAY).toISOString();
  assert.equal(pace(['finish', 't1', '--used', '2', '--resets', later]).out.cost, null);
});

function standIn(name, script) {
  if (process.platform === 'win32') {
    writeFileSync(join(home, `${name}.cjs`), script);
    writeFileSync(join(home, `${name}.cmd`), `@node "%~dp0${name}.cjs" %*\r\n`);
    return join(home, `${name}.cmd`);
  }
  const file = join(home, name);
  writeFileSync(file, `#!/usr/bin/env node\n${script}`);
  chmodSync(file, 0o755);
  return file;
}

test('usage is read from Claude Code', () => {
  const message = { type: 'assistant', usage_report: { rate_limits: { limits: [{ kind: 'weekly_all', percent: 5, resets_at: resets }] } } };
  const { out } = pace(['check'], standIn('claude', `console.log('${JSON.stringify(message)}')`));
  assert.equal(out.verdict, 'go');
  assert.equal(out.weekly[0].used, 5);
});

test('a signed-out Claude Code is named as the reason', () => {
  const answering = (loggedIn) => standIn('claude', `
    if (process.argv[2] === 'auth') { console.log(JSON.stringify({ loggedIn: ${loggedIn} }, null, 2)); process.exitCode = 1; }
    else console.log('{"type":"result"}');`);
  const { out } = pace(['check'], answering(false));
  assert.deepEqual([out.verdict, out.signed_out], ['unknown', true]);
  assert.equal(pace(['check'], answering(true)).out.signed_out, undefined);
  assert.equal(pace(['check', ...typed(20)], answering(false)).out.signed_out, undefined);
});

test('usage is read from Codex, which answers while its input is open', () => {
  const result = { rateLimits: { primary: null, secondary: { usedPercent: 7, windowDurationMins: 10080, resetsAt: Math.floor(Date.parse(resets) / 1000) } } };
  const codex = standIn('codex', `
    process.stdin.on('end', () => process.exit());
    require('node:readline').createInterface({ input: process.stdin }).on('line', (line) => {
      if (JSON.parse(line).id === 2) setTimeout(() => console.log('${JSON.stringify({ id: 2, result })}'), 200);
    });`);
  const { out } = pace(['check'], undefined, { CLAUDECODE: '', LAMPADEON_CODEX: codex });
  assert.equal(out.weekly[0].used, 7);
});

test('an unattended run needs the switch, limits read by itself, and room', () => {
  const reading = (percent) => standIn('claude', `console.log('${JSON.stringify({ usage_report: { rate_limits: { limits: [{ kind: 'weekly_all', percent, resets_at: resets }] } } })}')`);
  assert.equal(pace(['auto'], reading(5)).out.allowed, false);
  assert.equal(pace(['config', 'auto=maybe']).status, 2);
  pace(['config', 'auto=on']);
  assert.equal(pace(['auto'], reading(5)).out.allowed, true);
  assert.equal(pace(['auto'], reading(80)).out.allowed, false);
  assert.equal(pace(['auto']).out.allowed, false);
  assert.equal(pace(['auto', ...typed(5)], reading(5)).status, 2);
});

test('work is handed in without asking only after the volunteer chose it', () => {
  const claude = standIn('claude', `console.log('${JSON.stringify({ usage_report: { rate_limits: { limits: [{ kind: 'weekly_all', percent: 5, resets_at: resets }] } } })}')`);
  assert.equal(pace(['config', 'auto=on']).out.attention, null);
  assert.equal(pace(['auto'], claude).out.attention, 'result');
  assert.equal(pace(['config', 'attention=never']).status, 2);
  pace(['config', 'attention=trust']);
  assert.equal(pace(['auto'], claude).out.attention, 'trust');
  pace(['config', 'attention=decide']);
  assert.equal(pace(['auto'], claude).out.allowed, false);
});

test('a task taken again is measured from the last start', () => {
  pace(['start', 't1', ...typed(10)]);
  pace(['start', 't1', ...typed(30)]);
  assert.equal(pace(['finish', 't1', ...typed(34)]).out.cost, 4);
});
