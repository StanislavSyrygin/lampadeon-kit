// The verdicts of rules.mjs on the cases each rule exists for.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as rules from './rules.mjs';

const f = (path, extra = {}) => ({ path, bytes: 100, added: 10, status: 'changed', ...extra });
const errors = (r) => r.errors.length;
const none = { errors: [], warnings: [] };

test('pr-body: length counts the text, not the attribution and footer', () => {
  const footer = '<!-- claude-projects-attribution: {} -->\n_Requested by **X** · y_\nAI run: tool · model\n🤖 Generated with [Claude Code](https://claude.com/claude-code)';
  assert.deepEqual(rules.prBody(`Short.\nArchitecture checkpoint: none — x\n${footer}`, []), none);
  assert.equal(errors(rules.prBody('x'.repeat(801), [])), 1);
  assert.equal(errors(rules.prBody(footer, [])), 1);
});

test('pr-body: English, other languages only in quotes', () => {
  assert.equal(errors(rules.prBody('Добавляет журнал', [])), 1);
  assert.equal(errors(rules.prBody('Adds «Журнал» and `статус`.', [])), 0);
});

test('pr-body: code needs a filled Test strategy line', () => {
  const files = [f('plugins/a.mjs')];
  assert.equal(errors(rules.prBody('Adds a.', files)), 1);
  assert.equal(errors(rules.prBody('Adds a.\nTest strategy: <test files>', files)), 1);
  assert.equal(errors(rules.prBody('Adds a.\nTest strategy: a.test.mjs', files)), 0);
  assert.equal(errors(rules.prBody('Docs only.', [f('README.md')])), 0);
});

test('pr-size: warns over 500 added lines, fails over 1000, tests not counted', () => {
  assert.equal(rules.prSize([f('a.mjs', { added: 600 })]).warnings.length, 1);
  assert.equal(errors(rules.prSize([f('a.mjs', { added: 600 }), f('b.md', { added: 600 })])), 1);
  assert.deepEqual(rules.prSize([f('a.test.mjs', { added: 5000 }), f('LICENSE', { added: 5000 })]), none);
});

test('size: source and documents have their own limits', () => {
  assert.equal(rules.sizes([f('a.js', { bytes: 30_000 })]).warnings.length, 1);
  assert.equal(errors(rules.sizes([f('a.js', { bytes: 50_000 })])), 1);
  assert.equal(errors(rules.sizes([f('docs/a.md', { bytes: 30_000 })])), 1);
  assert.deepEqual(rules.sizes([f('icon.png', { bytes: 900_000 })]), none);
});

test('tests: source needs a test, or a reason', () => {
  assert.equal(errors(rules.tests([f('a.mjs')], 'Test strategy: later')), 1);
  assert.equal(errors(rules.tests([f('a.mjs')], 'Test strategy: none — a comment')), 0);
  assert.equal(errors(rules.tests([f('a.mjs'), f('test/a.test.mjs')], '')), 0);
});

test('language: Cyrillic fails outside quotes', () => {
  assert.equal(errors(rules.language([{ path: 'a.md', line: 'Статус' }, { path: 'b.md', line: 'The «Статус» page' }])), 1);
});

test('docs: a covered path needs its document or a reason', () => {
  const doc = { path: 'docs/a.md', text: '---\nstatus: active\naudience: all\ncovers: plugins/**\n---\n# A\n' };
  const files = [f('plugins/x/a.mjs')];
  assert.equal(errors(rules.docs([doc], files, '')), 1);
  assert.equal(errors(rules.docs([doc], files, 'Docs-Unaffected: <reason>')), 1);
  assert.equal(errors(rules.docs([doc], files, 'Docs-Unaffected: a comment')), 0);
  assert.equal(errors(rules.docs([doc], [...files, f('docs/a.md')], '')), 0);
  assert.equal(errors(rules.docs([{ path: 'docs/b.md', text: '# B' }], [f('docs/b.md')], '')), 1);
});

test('links: a relative link to a missing file fails', () => {
  const md = [{ path: 'docs/a.md', text: '[ok](../README.md) [web](https://x.org) [bad](missing.md)' }];
  assert.equal(errors(rules.links(md, (p) => p === 'README.md')), 1);
});

test('personal-data: a private address fails, the project domain passes', () => {
  assert.equal(errors(rules.personalData([{ path: 'a.md', line: 'write to someone@gmail.com.' }])), 1);
  assert.equal(errors(rules.personalData([{ path: 'a.md', line: 'info@lampadeon.org, @scope/name' }])), 0);
});

test('secrets: tokens and keys fail, and are not repeated in the message', () => {
  const token = `ghp_${'a1'.repeat(18)}`;
  const r = rules.secrets([{ path: 'a.mjs', line: `const t = '${token}'` }, { path: 'b.md', line: 'a task-based flow' }]);
  assert.equal(errors(r), 1);
  assert.ok(!r.errors[0].includes(token));
});
