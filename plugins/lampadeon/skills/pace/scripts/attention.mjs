// How closely the volunteer watches the work: the level in the settings, a
// level for one task, and whether they answered after the result was shown.
// Kept in ~/.lampadeon on this computer.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

export const HOME = process.env.LAMPADEON_HOME || join(homedir(), '.lampadeon');
export const CONFIG = join(HOME, 'config.json');
const TASKS = join(HOME, 'attention.json');

// trust: work is sent without asking. result: the volunteer sees it first.
// decide: they also agree to a plan before the work starts.
export const LEVELS = ['trust', 'result', 'decide'];

const read = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {});
export const readTasks = () => { try { return read(TASKS); } catch { return {}; } };

export function writeTasks(tasks) {
  mkdirSync(HOME, { recursive: true });
  writeFileSync(TASKS, `${JSON.stringify(tasks, null, 2)}\n`);
}

/** Changes one task's record; null removes it. */
export function setTask(key, change) {
  const { [key]: old, ...rest } = readTasks();
  writeTasks(change ? { ...rest, [key]: { ...old, ...change } } : rest);
}

/** The settings of version 0.8 and older said `handin` instead. */
export function attentionOf({ attention, handin }) {
  return attention ?? { auto: 'trust', ask: 'result' }[handin] ?? null;
}

/** The level in the settings, or null when the volunteer has not chosen one. */
export const settingOf = () => attentionOf(read(CONFIG));

/** The level for a task. Without any answer from the volunteer it is `result`. */
export function levelFor(key) {
  return readTasks()[key]?.level ?? settingOf() ?? 'result';
}
