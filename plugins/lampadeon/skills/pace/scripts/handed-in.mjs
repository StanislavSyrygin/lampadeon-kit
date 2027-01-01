// Work that waits for its review: for each task the token with which the
// tracker tells how that submission went, and nothing else. Kept in
// ~/.lampadeon until the task is closed or handed in again.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { HOME } from './attention.mjs';

const FILE = join(HOME, 'handed-in.json');
export const TOKEN = /^[A-Za-z0-9_-]{43}$/;

export function readHandedIn() {
  try { return existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}; } catch { return {}; }
}

/** Remembers a task's token; null forgets the task. */
export function setHandedIn(key, token) {
  const { [key]: old, ...rest } = readHandedIn();
  if (!old && !token) return;
  mkdirSync(HOME, { recursive: true });
  writeFileSync(FILE, `${JSON.stringify(token ? { ...rest, [key]: token } : rest, null, 2)}\n`, { mode: 0o600 });
}
