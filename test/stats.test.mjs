// What a task took, from made-up session records in a temporary home.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const SCRIPT = fileURLToPath(new URL('../plugins/lampadeon/skills/pace/scripts/stats.mjs', import.meta.url));
const T0 = Date.parse('2026-01-10T10:00:00Z');
const at = (minutes) => new Date(T0 + minutes * 60_000).toISOString();
let home;

beforeEach(() => {
  home = realpathSync(mkdtempSync(join(tmpdir(), 'lampadeon stats-')));
  write('ledger.jsonl', [{ event: 'start', task: 't1', at: at(-900) }, { event: 'drop', task: 't1', at: at(-800) }, { event: 'start', task: 't1', at: at(0) }]);
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

function write(name, rows) {
  const file = join(home, name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n')}\n`);
}

function stats(args, env = {}) {
  const run = spawnSync(process.execPath, [SCRIPT, ...args], {
    encoding: 'utf8', cwd: home,
    env: { ...process.env, CLAUDECODE: '1', CLAUDE_CODE_SESSION_ID: 's1', CLAUDE_EFFORT: 'high', LAMPADEON_HOME: home, CLAUDE_CONFIG_DIR: home, CODEX_HOME: home, ...env },
  });
  return { status: run.status, text: run.stdout, out: run.status === 0 ? JSON.parse(run.stdout) : null };
}

const answer = (id, minutes, output, more = {}) => ({
  type: 'assistant', timestamp: at(minutes), sessionId: 's1', gitBranch: 'main', isSidechain: false,
  message: { id, model: 'claude-opus-5-6', content: [{ type: 'text', text: 'SECRET' }], usage: { input_tokens: 10, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000, output_tokens: output } }, ...more,
});

test('Claude Code: this session and the task\'s branch, each answer once, pauses left out', () => {
  write('projects/p/s1.jsonl', [
    answer('before', -5, 999),
    { type: 'user', timestamp: at(1), sessionId: 's1' },
    answer('a', 2, 1), answer('a', 3, 50), // one answer in two rows
    'not json',
    answer('b', 60, 50), // after a pause of 57 minutes
    { ...answer('x', 61, 7), message: { id: 'x', model: '<synthetic>', usage: { output_tokens: 7 } } },
  ]);
  const agent = answer('c', 62, 400, { isSidechain: true });
  agent.message.model = 'claude-haiku-5-5';
  write('projects/p/s1/subagents/agent-1.jsonl', [agent]);
  write('projects/p/s2.jsonl', [
    answer('a', 3, 50, { sessionId: 's2', gitBranch: 'lampadeon/t1' }), // a resumed session repeats the past
    answer('d', 63, 100, { sessionId: 's2', gitBranch: 'lampadeon/t1' }),
    answer('e', 64, 5000, { sessionId: 's2', gitBranch: 'lampadeon/t10' }),
  ]);
  const { out, text } = stats(['t1']);
  assert.deepEqual(out.run, {
    tool: 'claude-code', active_minutes: 6,
    models: [
      { model: 'claude-opus-5-6', effort: 'high', input_tokens: 30, cache_write_tokens: 300, cache_read_tokens: 3000, output_tokens: 200 },
      { model: 'claude-haiku-5-5', input_tokens: 10, cache_write_tokens: 100, cache_read_tokens: 1000, output_tokens: 400 },
    ],
  });
  assert.equal(out.line, 'AI run: claude-code · claude-opus-5-6 (high), claude-haiku-5-5 · tokens: input 40, cache write 400, cache read 4k, output 600 · 6 min active');
  assert.ok(!text.includes('SECRET'));
});

test('Codex: the sessions of this folder, each count once', () => {
  const count = (minutes, total, last) => ({ type: 'event_msg', timestamp: at(minutes), payload: { type: 'token_count', info: { total_token_usage: { total_tokens: total }, last_token_usage: last } } });
  const session = (cwd) => [
    { type: 'session_meta', timestamp: at(-2), payload: { id: 'x', cwd } },
    { type: 'turn_context', timestamp: at(-2), payload: { model: 'gpt-x', effort: 'medium' } },
    count(-1, 10, { input_tokens: 9, output_tokens: 1 }),
    count(1, 10, { input_tokens: 9, output_tokens: 1 }), // the same as before the start
    count(2, 1210, { input_tokens: 1100, cached_input_tokens: 1000, output_tokens: 100 }),
    count(3, 1210, { input_tokens: 1100, cached_input_tokens: 1000, output_tokens: 100 }),
    { type: 'event_msg', timestamp: at(3), payload: { type: 'token_count', info: null } },
  ];
  write('sessions/2026/01/10/rollout-1.jsonl', session(home));
  write('sessions/2026/01/10/rollout-2.jsonl', session(join(home, 'other')));
  write('sessions/2026/01/10/rollout-3.jsonl', [
    { type: 'session_meta', timestamp: at(0), payload: { cwd: dirname(home) } },
    { type: 'turn_context', timestamp: at(0), payload: { model: 'gpt-x', effort: 'medium' } },
    count(2, 5, { input_tokens: 4, output_tokens: 1 }),
  ]);
  const { out } = stats(['t1'], { CLAUDECODE: '' });
  assert.deepEqual(out.run, { tool: 'codex', active_minutes: 3, models: [{ model: 'gpt-x', effort: 'medium', input_tokens: 104, cache_read_tokens: 1000, output_tokens: 101 }] });
});

test('without a start or records there are no numbers, and it says why', () => {
  assert.deepEqual(stats(['t2']).out, { run: null, reason: 't2 was not started here' });
  assert.deepEqual(stats(['t1']).out, { run: null, reason: 'No session records found' });
  assert.equal(stats([]).status, 2);
});
