// What the skills tell Claude to run has to exist.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const skillsDir = new URL('../plugins/lampadeon/skills/', import.meta.url);
const names = readdirSync(skillsDir);
const read = (url) => readFileSync(url, 'utf8').replaceAll('\r\n', '\n');
const script = read(new URL('pace/scripts/pace.mjs', skillsDir));

for (const name of names) {
  const dir = new URL(`${name}/`, skillsDir);
  const text = read(new URL('SKILL.md', dir));

  test(`${name}: the frontmatter names the skill`, () => {
    assert.match(text, new RegExp(`^---\\nname: ${name}\\ndescription: \\S`));
  });

  test(`${name}: every script path resolves`, () => {
    const paths = [...text.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/([\w./-]+)/g)].map((m) => m[1]);
    for (const path of paths) assert.ok(existsSync(fileURLToPath(new URL(`../${path}`, skillsDir))), path);
  });

  test(`${name}: every pace command exists`, () => {
    for (const [, command] of text.matchAll(/(?:`PACE|pace\.mjs") (\w+)/g)) assert.ok(script.includes(`'${command}'`), command);
  });
}

test('the volunteer can start each skill in plain words', () => {
  for (const name of ['setup', 'next', 'submit', 'review', 'report']) {
    const text = read(new URL(`${name}/SKILL.md`, skillsDir));
    assert.doesNotMatch(text, /disable-model-invocation/);
    assert.match(text, /^description: .*Use when /m);
  }
});

test('next declines only on the volunteer\'s word, and goes on to hand in', () => {
  const text = read(new URL('next/SKILL.md', skillsDir));
  assert.match(text, /`pool_next` with `decline`/);
  assert.match(text, /Never decline on your own/);
  assert.match(text, /`pool_about`/);
  assert.match(text, /skills\/submit\/SKILL\.md/);
});

test('handing in without asking depends on the attention level', () => {
  const submit = read(new URL('submit/SKILL.md', skillsDir));
  assert.ok(submit.indexOf('On `trust`, go on') > 0 && submit.indexOf('`PACE show <key>`') < submit.indexOf('`gh pr create --title'));
  assert.match(submit, /Do not merge/);
  assert.ok(submit.indexOf('stats.mjs" <key>`') < submit.indexOf('`gh pr create'));
  assert.match(submit, /this never holds up a hand-in/);
});

test('an unattended run asks the gate first and pushes only with the setting', () => {
  const text = read(new URL('auto/SKILL.md', skillsDir));
  assert.ok(text.indexOf('`PACE auto`') < text.indexOf('`pool_next`'));
  assert.match(text, /If `PACE attention <key>` does not answer `trust`, stop after the checks/);
  assert.match(read(new URL('auto/agents/openai.yaml', skillsDir)), /allow_implicit_invocation: false/);
});

test('a review ends with a verdict, merges nothing and runs no code unasked', () => {
  const text = read(new URL('review/SKILL.md', skillsDir));
  assert.ok(text.indexOf('On `trust`, go on') < text.indexOf('`pool_review` with'));
  assert.match(text, /Do not merge/);
  assert.match(text, /Do not run code from the result unless the volunteer agrees/);
  assert.doesNotMatch(text, /`pool_submit`/);
  for (const name of ['next', 'auto']) assert.match(read(new URL(`${name}/SKILL.md`, skillsDir)), /label `review`[\s\S]*skills\/review\/SKILL\.md/);
});

test('a report is shown before it is sent', () => {
  const text = read(new URL('report/SKILL.md', skillsDir));
  assert.ok(text.indexOf('ask for a yes') < text.indexOf('`pool_report`'));
});
