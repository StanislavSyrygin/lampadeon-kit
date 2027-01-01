// What a volunteer hears about returned work when Claude Code opens, against a stand-in tracker.
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const plugin = new URL('../plugins/lampadeon/', import.meta.url);
const HOOK = fileURLToPath(new URL('hooks/returned.mjs', plugin));
const PACE = fileURLToPath(new URL('skills/pace/scripts/pace.mjs', plugin));
const TOKEN = 'A'.repeat(43);
let home; let server; let asked; let answer; let env;

const pace = (...args) => spawnSync(process.execPath, [PACE, ...args], { encoding: 'utf8', env });
const kept = () => JSON.parse(readFileSync(join(home, 'handed-in.json'), 'utf8'));
const open = () => new Promise((resolve, reject) => {
  const child = spawn(process.execPath, [HOOK], { env, stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.on('close', (code) => (code ? reject(new Error(`exit ${code}`)) : resolve(out ? JSON.parse(out) : null)));
});
const returned = (more = {}) => [200, { key: 't1', state: 'returned', due_at: new Date(Date.now() + 71.5 * 3600_000).toISOString(), reason: 'The form\n\nhas no button.', ...more }];

beforeEach(async () => {
  home = mkdtempSync(join(tmpdir(), 'lampadeon kit-'));
  asked = [];
  server = createServer((req, res) => {
    asked.push(req.url);
    res.writeHead(answer[0], { 'content-type': 'application/json' }).end(typeof answer[1] === 'string' ? answer[1] : JSON.stringify(answer[1]));
  });
  await new Promise((done) => { server.listen(0, '127.0.0.1', done); });
  env = { ...process.env, LAMPADEON_HOME: home, LAMPADEON_TRACKER: `http://127.0.0.1:${server.address().port}` };
});
afterEach(() => { server.close(); rmSync(home, { recursive: true, force: true }); });

test('nothing is asked while nothing is handed in', async () => {
  assert.equal(await open(), null);
  assert.deepEqual(asked, []);
});

test('returned work is told with the reason and the time left', async () => {
  pace('finish', 't1', '--watch', TOKEN);
  answer = returned();
  const out = await open();
  assert.deepEqual(asked, [`/api/returned/${TOKEN}`]);
  assert.match(out.systemMessage, /t1 came back from its review, 2 days left\. The note: The form has no button\./);
  assert.equal(out.hookSpecificOutput.hookEventName, 'SessionStart');
  assert.match(out.hookSpecificOutput.additionalContext, /"The form has no button\."/);
  assert.notEqual(await open(), null, 'again at the next start, while it is not handed in');
});

test('silence while it is in review, out of time, or the tracker is away', async () => {
  pace('finish', 't1', '--watch', TOKEN);
  for (answer of [[200, { key: 't1', state: 'in review' }], returned({ due_at: '2020-01-01T00:00:00Z' }), [502, '<html>'], [404, '<html>'], [200, '<html>']]) assert.equal(await open(), null);
  assert.deepEqual(kept(), { t1: TOKEN });
  env.LAMPADEON_TRACKER = 'http://127.0.0.1:1';
  assert.equal(await open(), null);
});

test('a closed task, or one handed in without a token, is forgotten', async () => {
  for (answer of [[200, { key: 't1', state: 'closed' }], [404, { error: 'not found' }]]) {
    pace('finish', 't1', '--watch', TOKEN);
    assert.equal(await open(), null);
    assert.deepEqual(kept(), {});
  }
  pace('finish', 't1', '--watch', TOKEN);
  pace('drop', 't1');
  assert.deepEqual(kept(), {});
});

test('only a token is taken, and only at the finish', () => {
  for (const args of [['finish', 't1', '--watch', 'https://example.com'], ['start', 't1', '--watch', TOKEN]]) {
    const run = pace(...args);
    assert.equal(run.status, 2);
    assert.match(run.stderr, /--watch is the token/);
  }
});
