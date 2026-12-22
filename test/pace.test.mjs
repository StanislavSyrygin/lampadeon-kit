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

beforeEach(() => { home = mkdtempSync(join(tmpdir(), 'lampadeon-')); });
afterEach(() => rmSync(home, { recursive: true, force: true }));

function pace(args, claude = join(home, 'missing')) {
  const run = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8', env: { ...process.env, LAMPADEON_HOME: home, CLAUDE_CODE_EXECPATH: claude },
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
    ['check', '--used', '10', '--resets', '2020-01-01'], ['check', '--unknown'],
  ]) assert.equal(pace(args).status, 2, args.join(' '));
});

test('without Claude Code the verdict is unknown', () => {
  assert.equal(pace(['check']).out.verdict, 'unknown');
});

test('a finished task is measured and counts towards the share', () => {
  assert.equal(pace(['check', ...typed(20)]).out.verdict, 'go');
  pace(['start', 't1', ...typed(20)]);
  assert.equal(pace(['start', 't1', ...typed(20)]).status, 2);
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

test('usage is read from Claude Code', { skip: process.platform === 'win32' }, () => {
  const fake = join(home, 'claude');
  const message = { type: 'assistant', usage_report: { rate_limits: { limits: [{ kind: 'weekly_all', percent: 5, resets_at: resets }] } } };
  writeFileSync(fake, `#!/bin/sh\necho '${JSON.stringify(message)}'\n`);
  chmodSync(fake, 0o755);
  const { out } = pace(['check'], fake);
  assert.equal(out.verdict, 'go');
  assert.equal(out.weekly[0].used, 5);
});
