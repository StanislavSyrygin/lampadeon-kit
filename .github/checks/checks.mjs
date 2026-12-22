// Runs the rules of rules.mjs on this branch against its base and prints the
// verdict. Errors fail the run; warnings print as GitHub annotations.
//
//   In a pull request (pr-checks.yml): the description comes from the event.
//   Locally: VERIFY_PR_BODY="$(cat body.md)" node .github/checks/checks.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import * as rules from './rules.mjs';

const git = (...args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], { encoding: 'utf8', maxBuffer: 64 << 20 });
const lines = (text) => text.split('\n').filter(Boolean);
const mergeBase = git('merge-base', process.env.BASE_REF ?? 'origin/main', 'HEAD').trim();

function readBody() {
  if (process.env.VERIFY_PR_BODY !== undefined) return process.env.VERIFY_PR_BODY;
  const path = process.env.GITHUB_EVENT_PATH;
  if (!path) return null;
  return JSON.parse(readFileSync(path, 'utf8')).pull_request?.body ?? '';
}

const added = new Map(lines(git('diff', '--numstat', '--no-renames', mergeBase, 'HEAD')).map((l) => {
  const [n, , path] = l.split('\t');
  return [path, Number(n) || 0];
}));
const files = lines(git('diff', '--name-status', '--no-renames', mergeBase, 'HEAD')).map((l) => {
  const [s, path] = l.split('\t');
  const status = s === 'D' ? 'removed' : 'changed';
  return { path, status, added: added.get(path) ?? 0, bytes: status === 'removed' ? 0 : statSync(path).size };
});

const addedLines = [];
let current = null;
for (const l of git('diff', '-U0', '--no-color', '--no-renames', mergeBase, 'HEAD').split('\n')) {
  if (l.startsWith('+++ ')) current = l.slice(4).replace(/^b\//, '');
  else if (l.startsWith('+')) addedLines.push({ path: current, line: l.slice(1) });
}

const md = lines(git('ls-files', '*.md')).filter(existsSync).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
const changed = new Set(files.map((f) => f.path));
const body = readBody();

const verdicts = {
  'pr-body': body === null ? { errors: [], warnings: ['pr-body: not judged; set VERIFY_PR_BODY'] } : rules.prBody(body, files),
  'pr-size': rules.prSize(files),
  size: rules.sizes(files),
  tests: rules.tests(files, body),
  language: rules.language(addedLines),
  docs: rules.docs(md.filter((d) => d.path.startsWith('docs/')), files, body),
  links: rules.links(md.filter((d) => changed.has(d.path)), existsSync),
  'personal-data': rules.personalData(addedLines),
  secrets: rules.secrets(addedLines),
};

let failed = 0;
for (const [name, { errors, warnings }] of Object.entries(verdicts)) {
  for (const w of warnings) console.log(`::warning title=${name}::${w}`);
  for (const e of errors) console.log(`::error title=${name}::${e}`);
  failed += errors.length;
  console.log(`${errors.length ? 'FAIL' : 'ok  '} ${name}`);
}
process.exit(failed ? 1 : 0);
