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

test('skills that write to the tracker or GitHub start only by hand', () => {
  for (const name of ['setup', 'next', 'submit', 'review']) {
    assert.match(read(new URL(`${name}/SKILL.md`, skillsDir)), /^disable-model-invocation: true$/m);
    assert.match(read(new URL(`${name}/agents/openai.yaml`, skillsDir)), /allow_implicit_invocation: false/);
  }
});

test('next takes one offered task, and declines only on the volunteer\'s word', () => {
  const text = read(new URL('next/SKILL.md', skillsDir));
  assert.match(text, /`pool_next` with `decline`/);
  assert.match(text, /Never decline on your own/);
  assert.match(text, /`pool_about`/);
});

test('an unattended run asks the gate first and hands nothing in', () => {
  const text = read(new URL('auto/SKILL.md', skillsDir));
  assert.ok(text.indexOf('`PACE auto`') < text.indexOf('`pool_claim`'));
  assert.match(text, /Do not push, open a pull request, or call `pool_submit` or `pool_release`/);
  assert.match(read(new URL('auto/agents/openai.yaml', skillsDir)), /allow_implicit_invocation: false/);
});
