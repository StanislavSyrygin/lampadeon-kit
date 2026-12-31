#!/usr/bin/env node
// Claude Code runs this before a push, a pull request and a hand-in, and when
// the volunteer writes something. On the attention levels `result` and `decide`
// a Lampadeon task's work leaves the computer only after `pace.mjs show` and a
// message from the volunteer after it. Everything else passes untouched: this
// runs in the volunteer's other projects too.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';
import { LEVELS, levelFor, readTasks, settingOf, writeTasks } from '../skills/pace/scripts/attention.mjs';

const git = (cwd, ...args) => spawnSync('git', args, { cwd, encoding: 'utf8', windowsHide: true }).stdout?.trim() || null;
// `push` as the command itself, after git's own options.
const PUSH = /\bgit(?:\s+-\S+(?:\s+(?:"[^"]*"|'[^']*'|[^\s;&|]+))?)*\s+push\b/;
const keyIn = (text) => /\blampadeon\/([\w-]+)/.exec(text ?? '')?.[1] ?? null;

/** The volunteer wrote something: what was shown in this session before that has its answer. */
function answered({ session_id: session }) {
  const tasks = readTasks();
  const waiting = Object.values(tasks).filter((t) => t.shown && !t.answered && (!t.session || t.session === session));
  if (!waiting.length) return;
  for (const task of waiting) task.answered = true;
  writeTasks(tasks);
}

/** The folder a command works in: after a leading `cd`, or in `git -C`. */
function folderOf(command, cwd) {
  const word = `("[^"]+"|'[^']+'|[^\\s;&|]+)`;
  const named = new RegExp(`(?:^|[;&|]\\s*)(?:cd|Set-Location)\\s+${word}`).exec(command)?.[1]
    ?? new RegExp(`\\bgit\\s+-C\\s+${word}`).exec(command)?.[1];
  if (!named) return cwd;
  const path = named.replace(/^["']|["']$/g, '').replace(/^~(?=$|[\\/])/, homedir()).replace(/^\/([a-z])\//i, process.platform === 'win32' ? '$1:/' : '$&');
  return resolve(cwd, path);
}

/** Why the call may not go ahead, or null. */
function objection({ tool_name: tool, tool_input: input, cwd }) {
  const command = input?.command;
  let key = input?.key;
  let head = null;
  if (command !== undefined) {
    const push = PUSH.test(command);
    if (!push && !/\bgh\s+pr\s+create\b/.test(command)) return null;
    const folder = folderOf(command, cwd);
    key = keyIn(command) ?? keyIn(git(folder, 'branch', '--show-current'));
    head = push ? git(folder, 'rev-parse', 'HEAD') : null;
  } else if (!/__pool_(submit|review)$/.test(tool)) return null;
  if (!key || levelFor(key) === 'trust') return null;

  const task = readTasks()[key];
  const ask = `Show the volunteer the result, run \`pace.mjs show ${key}\`, and end your turn with the question. Go on when they have said yes.`;
  if (!task?.shown) return `The volunteer wants to see task ${key} before it is sent. ${ask}`;
  if (!task.answered) return `The volunteer has not answered yet about task ${key}. End your turn and wait for their word.`;
  if (head && task.head && head !== task.head) return `Task ${key} has commits that the volunteer has not seen. ${ask}`;
  return null;
}

/** Why the volunteer has to confirm that they want to watch less closely, or null. */
function loosens({ tool_input: input }) {
  const [, one, forOne, forAll] = /\bpace\.mjs["']?\s+(?:attention\s+["']?([\w-]+)["']?\s+["']?(\w+)|config\b[^;&|]*\battention=(\w+))/.exec(input?.command ?? '') ?? [];
  const now = one ? levelFor(one) : settingOf();
  const next = forOne ?? forAll;
  if (!now || !LEVELS.includes(next) || LEVELS.indexOf(next) >= LEVELS.indexOf(now)) return null;
  return `Lampadeon: from the attention level "${now}" to "${next}"${one ? ` for task ${one}` : ''}. Claude will ask you less before it sends work.`;
}

const event = JSON.parse(readFileSync(0, 'utf8'));
if (event.hook_event_name === 'UserPromptSubmit') answered(event);
else {
  const refusal = objection(event);
  const reason = refusal ?? loosens(event);
  if (reason) {
    console.log(JSON.stringify({
      hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: refusal ? 'deny' : 'ask', permissionDecisionReason: reason },
    }));
  }
}
