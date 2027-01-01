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
/** The volunteer wrote something: what was shown in this session before that has its answer. */
function answered({ session_id: session }) {
  const tasks = readTasks();
  const waiting = Object.values(tasks).filter((t) => t.shown && !t.answered && (!t.session || t.session === session));
  if (!waiting.length) return;
  for (const task of waiting) task.answered = true;
  writeTasks(tasks);
}

const WORD = `"[^"]+"|'[^']+'|[^\\s;&|]+`;
const GIT = `\\bgit(?<options>(?:\\s+-\\S+(?:\\s+(?:${WORD}))?)*)\\s+`;
// The steps of a command that matter here, in their order. A step's arguments
// are only looked at, not consumed: text in them may hide the next step.
const STEP = new RegExp(`(?:(?:^|[;&|({\\n])\\s*(?:cd|Set-Location)\\s+(?<folder>${WORD})`
  + `|${GIT}(?<verb>push|switch|checkout|commit|merge|rebase|cherry-pick|revert|am|pull)\\b|\\b(?<create>gh\\s+pr\\s+create)\\b)`
  + `(?=(?<args>(?:"[^"]*"|'[^']*'|[\\\\\`]\\r?\\n|[^;&|\\n"'])*))`, 'g');
// A task's branch as an argument. Not a path: the plugin's own folder is `.../lampadeon/lampadeon/<version>`.
const BRANCH = /(?:^|[\s"':+=]|refs\/heads\/)lampadeon\/(t\d+)\b/g;
const HEAD = /(?:--head|-H)(?:\s+|=)["']?(?:[\w-]+:)?lampadeon\/(t\d+)\b/g;
const keysIn = (text, pattern) => [...(text ?? '').matchAll(pattern)].map((m) => m[1]);

function pathFrom(folder, word) {
  const path = word.replace(/^["']|["']$/g, '').replace(/^~(?=$|[\\/])/, homedir()).replace(/^\/([a-z])\//i, process.platform === 'win32' ? '$1:/' : '$&');
  return resolve(folder, path);
}

/** What a command sends: { key, head, fresh } for each task. `fresh`: it also makes commits first. */
function sendings(command, cwd) {
  const found = [];
  let folder = cwd;
  let switched = [];
  let fresh = false;
  for (const { groups: { folder: to, options, verb, create, args } } of command.matchAll(STEP)) {
    if (to) {
      folder = pathFrom(folder, to);
      switched = [];
    } else if (verb === 'switch' || verb === 'checkout') switched = keysIn(args, BRANCH);
    else if (verb && verb !== 'push') fresh = true;
    else {
      const other = new RegExp(`\\s-C\\s+(${WORD})`).exec(options ?? '')?.[1];
      const where = other ? pathFrom(folder, other) : folder;
      let keys = keysIn(args, create ? HEAD : BRANCH);
      if (!keys.length) keys = switched;
      if (!keys.length) keys = keysIn(git(where, 'branch', '--show-current'), BRANCH);
      for (const key of keys) {
        const head = git(where, 'rev-parse', '--verify', '-q', `refs/heads/lampadeon/${key}`) ?? git(where, 'rev-parse', '--verify', '-q', 'HEAD');
        found.push({ key, head, fresh });
      }
    }
  }
  return found;
}

/** Why this task's work may not be sent, or null. */
function objectionTo({ key, head, fresh }) {
  if (levelFor(key) === 'trust') return null;
  const task = readTasks()[key];
  const ask = `Show the volunteer the result, run \`pace.mjs show ${key}\`, and end your turn with the question. Go on when they have said yes.`;
  if (!task?.shown) return `The volunteer wants to see task ${key} before it is sent. ${ask}`;
  if (!task.answered) return `The volunteer has not answered yet about task ${key}. End your turn and wait for their word.`;
  if (fresh) return `This command makes commits and sends task ${key} at once, so the volunteer cannot see them first. Commit in a command of its own.`;
  if (head && task.head && head !== task.head) return `Task ${key} has commits that the volunteer has not seen. ${ask}`;
  return null;
}

/** Why the call may not go ahead, or null. */
function objection({ tool_name: tool, tool_input: input, cwd }) {
  if (input?.command !== undefined) return sendings(input.command, cwd).map(objectionTo).find(Boolean) ?? null;
  return /__pool_(submit|review)$/.test(tool) && input?.key ? objectionTo({ key: input.key }) : null;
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
