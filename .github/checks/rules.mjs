// The repository's checks, as pure functions: each takes what it judges and
// answers { errors, warnings }, lists of one-line messages. checks.mjs feeds
// them from git and the pull request; rules.test.mjs pins them.

export const LIMITS = Object.freeze({
  prBody: 800, // characters; attribution and footer lines not counted
  prLines: { warn: 500, fail: 1000 }, // added lines; tests not counted
  source: { warn: 20_000, fail: 40_000 }, // bytes
  doc: { warn: 10_000, fail: 20_000 },
});

const CYRILLIC = /[\u0400-\u04FF]/;
const result = () => ({ errors: [], warnings: [] });

export const isSource = (p) => /\.(m?js|ts)$/.test(p);
export const isTest = (p) => /\.test\.m?js$/.test(p);
const isDoc = (p) => p.endsWith('.md');
const isGenerated = (p) => /(^|\/)(package-lock\.json|LICENSE)$/.test(p);

const isBoilerplate = (line) =>
  /^<!-- claude-projects-attribution/.test(line) ||
  /^_Requested by \*\*/.test(line) ||
  /Generated with \[Claude Code\]/.test(line) ||
  /^https:\/\/claude\.ai\/code\/session_/.test(line) ||
  /^AI run:/.test(line) ||
  /^Architecture checkpoint:/.test(line);

/** Text with quoted material removed: `code`, fenced blocks, «…», "…", quote blocks. */
export function unquoted(text) {
  return text
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`\n]*`/g, '')
    .replace(/«[^»\n]*»/g, '')
    .replace(/"[^"\n]*"/g, '')
    .split('\n').filter((l) => !/^\s*>/.test(l)).join('\n');
}

/** A record line with a real value: the template's `<...>` placeholder does not count. */
const recordLine = (body, name) => new RegExp(`^${name}:[ \\t]*(?!<)\\S`, 'm').test(body ?? '');
const changedSource = (files) => files.filter((f) => isSource(f.path) && !isTest(f.path) && f.status !== 'removed');

/** The description: English, short, with the record lines the change needs. */
export function prBody(body, files) {
  const r = result();
  const counted = body.split('\n').filter((l) => !isBoilerplate(l.trim())).join('\n').trim();
  if (!counted) r.errors.push('pr-body: the description is empty');
  if (counted.length > LIMITS.prBody) r.errors.push(`pr-body: the description is ${counted.length} characters; the limit is ${LIMITS.prBody}`);
  if (CYRILLIC.test(unquoted(counted))) r.errors.push('pr-body: the description is in English; quote other languages in `code` or «…»');
  if (changedSource(files).length && !recordLine(body, 'Test strategy')) r.errors.push("pr-body: code changes need a line 'Test strategy: <test files, or none — why>'");
  if (!recordLine(body, 'Architecture checkpoint')) r.warnings.push("pr-body: add a line 'Architecture checkpoint: none — <why>' (or the impact)");
  return r;
}

/** The change itself is small enough to review. */
export function prSize(files) {
  const r = result();
  const added = files.filter((f) => !isTest(f.path) && !isGenerated(f.path)).reduce((n, f) => n + f.added, 0);
  const { warn, fail } = LIMITS.prLines;
  if (added > fail) r.errors.push(`pr-size: ${added} added lines without tests; the limit is ${fail}, split the pull request`);
  else if (added > warn) r.warnings.push(`pr-size: ${added} added lines without tests; consider splitting (warning from ${warn})`);
  return r;
}

export function sizes(files) {
  const r = result();
  for (const f of files) {
    const limit = isDoc(f.path) ? LIMITS.doc : isSource(f.path) ? LIMITS.source : null;
    if (!limit || f.status === 'removed') continue;
    if (f.bytes > limit.fail) r.errors.push(`size: ${f.path} is ${f.bytes} bytes; the limit is ${limit.fail}`);
    else if (f.bytes > limit.warn) r.warnings.push(`size: ${f.path} is ${f.bytes} bytes; consider splitting it (warning from ${limit.warn})`);
  }
  return r;
}

/** A source change comes with a test change, or the description says why not. */
export function tests(files, body) {
  const r = result();
  const source = changedSource(files);
  if (!source.length || files.some((f) => isTest(f.path) && f.status !== 'removed')) return r;
  if (/^Test strategy:\s*none\s*[—–-]\s*\S/m.test(body ?? '')) return r;
  r.errors.push(`tests: ${source.map((f) => f.path).join(', ')} changed and no test did; add one, or 'Test strategy: none — <why>'`);
  return r;
}

export function language(addedLines) {
  const r = result();
  const seen = new Map();
  for (const { path, line } of addedLines) {
    if (!isTest(path) && CYRILLIC.test(unquoted(line))) seen.set(path, (seen.get(path) ?? 0) + 1);
  }
  for (const [path, n] of seen) r.errors.push(`language: ${path} adds ${n} lines in another language outside quotes; write them in English`);
  return r;
}

/** Frontmatter of a Markdown file: { status, audience, covers: [globs] }, or null. */
export function frontmatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!m) return null;
  const fm = {};
  for (const line of m[1].split('\n')) {
    const kv = /^(\w[\w-]*):\s*(.*)$/.exec(line);
    if (kv) fm[kv[1]] = kv[2].trim();
  }
  fm.covers = (fm.covers ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  return fm;
}

/** A glob with * (one segment) and ** (any depth) as a RegExp. */
export const globRe = (g) => new RegExp(`^${g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*\/?/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*')}$`);

export function docs(docsFiles, files, body) {
  const r = result();
  const changed = new Set(files.map((f) => f.path));
  for (const d of docsFiles) {
    const fm = frontmatter(d.text);
    if (!fm) {
      if (changed.has(d.path)) r.errors.push(`docs: ${d.path} has no frontmatter (status, audience, covers)`);
      continue;
    }
    if (changed.has(d.path)) continue;
    const hit = files.find((f) => fm.covers.some((g) => globRe(g).test(f.path)));
    if (hit && !recordLine(body, 'Docs-Unaffected')) r.errors.push(`docs: ${hit.path} is covered by ${d.path}; update it or add 'Docs-Unaffected: <reason>'`);
  }
  return r;
}

export function links(mdFiles, exists) {
  const r = result();
  for (const d of mdFiles) {
    for (const m of d.text.matchAll(/\]\(([^)\s#]+)(#[^)]*)?\)/g)) {
      if (/^[a-z]+:/i.test(m[1]) || m[1].startsWith('/')) continue;
      const parts = d.path.split('/').slice(0, -1);
      for (const s of m[1].split('/')) { if (s === '..') parts.pop(); else if (s && s !== '.') parts.push(s); }
      if (!exists(parts.join('/'))) r.errors.push(`links: ${d.path} links to ${m[1]}, which does not exist`);
    }
  }
  return r;
}

export function personalData(addedLines) {
  const r = result();
  for (const { path, line } of addedLines) {
    if (isTest(path)) continue;
    for (const [address] of line.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) {
      if (/@(lampadeon\.org|example\.(com|org)|anthropic\.com)$/i.test(address) || address.startsWith('git@')) continue;
      r.errors.push(`personal-data: ${path} adds an e-mail address; keep addresses out of the repository`);
    }
  }
  return r;
}

const SECRETS = [
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/,
  /\bgh[pousr]_[A-Za-z0-9]{30,}/,
  /\bgithub_pat_\w{30,}/,
  /\bsk-[A-Za-z0-9_-]{20,}/,
  /\bAKIA[0-9A-Z]{16}\b/,
  /\beyJ[\w-]{10,}\.eyJ[\w-]{10,}\./,
];

export function secrets(addedLines) {
  const r = result();
  for (const { path, line } of addedLines) {
    // The value itself is not printed: the log is public.
    if (SECRETS.some((re) => re.test(line))) r.errors.push(`secrets: ${path} adds what looks like a key or token; remove it and revoke it`);
  }
  return r;
}
