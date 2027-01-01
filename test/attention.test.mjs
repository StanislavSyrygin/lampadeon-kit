// The guard that holds a task's work back until the volunteer has seen it.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const plugin = new URL('../plugins/lampadeon/', import.meta.url);
const GATE = fileURLToPath(new URL('hooks/gate.mjs', plugin));
const PACE = fileURLToPath(new URL('skills/pace/scripts/pace.mjs', plugin));
let home;
let repo;

const git = (...args) => spawnSync('git', ['-c', 'user.name=T', '-c', 'user.email=t@example.com', ...args], { cwd: repo, encoding: 'utf8' });
const run = (file, args, input) => spawnSync(process.execPath, [file, ...args], {
  cwd: repo, input, encoding: 'utf8', env: { ...process.env, LAMPADEON_HOME: home, CLAUDE_CODE_SESSION_ID: 's1' },
});
const pace = (...args) => JSON.parse(run(PACE, args).stdout);
/** The reason the guard refuses, or null. */
function gate(tool_name, tool_input, cwd = repo) {
  const { stdout, status, stderr } = run(GATE, [], JSON.stringify({ hook_event_name: 'PreToolUse', session_id: 's1', cwd, tool_name, tool_input }));
  assert.equal(status, 0, stderr);
  return stdout ? JSON.parse(stdout).hookSpecificOutput.permissionDecisionReason : null;
}
const bash = (command, cwd) => gate('Bash', { command }, cwd);
const says = (session_id = 's1') => run(GATE, [], JSON.stringify({ hook_event_name: 'UserPromptSubmit', session_id, prompt: 'yes' }));
const PUSH = 'git push -u origin lampadeon/t1';

beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'lampadeon home-'));
  repo = join(home, 'the repo');
  mkdirSync(repo);
  git('init', '-q', '-b', 'lampadeon/t1');
  git('commit', '-q', '--allow-empty', '-m', 'one');
});
afterEach(() => rmSync(home, { recursive: true, force: true }));

test('on trust nothing is held back', () => {
  pace('config', 'attention=trust');
  assert.equal(bash(PUSH), null);
  assert.equal(gate('mcp__plugin_lampadeon_tracker__pool_submit', { key: 't1' }), null);
});

test('on result the work waits until it was shown and the volunteer answered', () => {
  pace('config', 'attention=result');
  assert.match(bash(PUSH), /wants to see task t1/);
  says();
  assert.match(bash(PUSH), /wants to see/);
  pace('show', 't1');
  assert.match(bash(PUSH), /not answered yet/);
  says('another');
  assert.match(bash(PUSH), /not answered yet/);
  says();
  for (const command of [PUSH, 'gh pr create --title x']) assert.equal(bash(command), null);
  assert.equal(gate('mcp__claude_ai_Lampadeon_MCP__pool_submit', { key: 't1' }), null);
});

test('commits made after the answer are shown again', () => {
  pace('config', 'attention=decide');
  pace('show', 't1');
  says();
  git('commit', '-q', '--allow-empty', '-m', 'two');
  assert.match(bash(PUSH), /has not seen/);
});

const PLUGIN = 'node "/home/me/.claude/plugins/cache/lampadeon/lampadeon/0.10.0/skills/pace/scripts/stats.mjs" t1';

test('the path of the installed plugin is not taken for a task', () => {
  const both = [PUSH, `${PLUGIN}\n${PUSH}`, `${PLUGIN} && git push`, `${PLUGIN}; gh pr create --head me:lampadeon/t1`];
  // The settings trust, the volunteer asked to see this one task.
  pace('config', 'attention=trust');
  pace('attention', 't1', 'result');
  for (const command of both) assert.match(bash(command), /see task t1 /, command);
  pace('config', 'attention=result');
  pace('show', 't1');
  says();
  for (const command of both) assert.equal(bash(command), null, command);
});

test('the task is the one that is pushed, not one that is mentioned', () => {
  pace('config', 'attention=trust');
  pace('attention', 't1', 'result');
  for (const command of ['git fetch origin lampadeon/t2; git push', 'gh pr create --title "after lampadeon/t2"', 'echo "don\'t" && git push && echo \'x\'']) {
    assert.match(bash(command), /task t1 /, command);
  }
  assert.equal(bash('git push origin lampadeon/t2'), null);
  git('switch', '-q', '-c', 'main');
  for (const command of ['git switch lampadeon/t1 && git push', 'git push origin HEAD:refs/heads/lampadeon/t1', 'git push fork +lampadeon/t1']) {
    assert.match(bash(command), /task t1 /, command);
  }
  assert.equal(bash(`${PLUGIN}; git push`), null);
});

test('a commit and its push in one command are held back', () => {
  pace('config', 'attention=result');
  pace('show', 't1');
  says();
  assert.match(bash('git commit -am fix && git push'), /Commit in a command of its own/);
  assert.equal(bash('git push'), null);
});

test('without a setting the volunteer is asked', () => {
  assert.match(bash('git push'), /wants to see/);
  assert.match(gate('mcp__plugin_lampadeon_tracker__pool_review', { key: 't9' }), /t9/);
});

test('the branch is found from another folder', () => {
  for (const command of ['cd "the repo" && git push', 'git -C "the repo" push origin HEAD', 'cd "the repo"; gh pr create --fill']) {
    assert.match(bash(command, home), /t1/, command);
  }
});

test('other projects and other commands are left alone', () => {
  git('switch', '-q', '-c', 'mine');
  assert.equal(bash('git push'), null);
  git('switch', '-q', 'lampadeon/t1');
  for (const command of ['git status', 'git log --grep push', 'npm test']) assert.equal(bash(command), null, command);
  says();
  assert.equal(existsSync(join(home, 'attention.json')), false);
});

test('one task can have its own level, until it is finished', () => {
  pace('config', 'attention=trust');
  assert.equal(pace('attention', 't1', 'result').attention, 'result');
  assert.match(bash(PUSH), /wants to see/);
  assert.equal(pace('config').attention, 'trust');
  assert.equal(run(PACE, ['attention', 't1', 'never']).status, 2);
  pace('start', 't1', '--used', '1', '--resets', new Date(Date.now() + 86400_000).toISOString());
  assert.equal(pace('attention', 't1').attention, 'result');
  pace('finish', 't1', '--used', '1', '--resets', new Date(Date.now() + 86400_000).toISOString());
  assert.equal(pace('attention', 't1').attention, 'trust');
});

test('watching less closely needs the volunteer\'s confirmation, watching more does not', () => {
  const change = (what) => bash(`node "/plugins/the plugin/pace.mjs" ${what}`);
  assert.equal(change('config strategy=even attention=trust'), null); // the first choice, at setup
  pace('config', 'attention=result');
  assert.match(change('config attention=trust'), /from the attention level "result" to "trust"/);
  assert.match(change('attention t1 trust'), /for task t1/);
  assert.equal(change('attention t1 decide'), null);
  assert.equal(change('attention t1'), null);
});

test('the settings of older versions are understood', () => {
  writeFileSync(join(home, 'config.json'), '{"handin":"auto"}');
  assert.equal(bash(PUSH), null);
  assert.equal(pace('config', 'strategy=even').attention, 'trust');
  assert.equal(JSON.parse(readFileSync(join(home, 'config.json'), 'utf8')).handin, undefined);
});

test('every hook runs a file that exists', () => {
  const text = readFileSync(new URL('hooks/hooks.json', plugin), 'utf8');
  for (const [, path] of text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/g)) assert.ok(existsSync(new URL(path, plugin)), path);
});
