---
name: auto
description: One unattended Lampadeon run - do a small low-risk task from start to report if the weekly limit leaves room. Use only when a scheduled task that the volunteer made names this skill.
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" *) mcp__plugin_lampadeon_tracker__pool_next
---

Do one Lampadeon task while the volunteer is away. Nobody answers questions during this run. Write in the volunteer's language.

`PACE` below stands for `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs"`. If that path still shows `${CLAUDE_PLUGIN_ROOT}`, use the plugin's own folder instead: the one that holds `skills/`, two levels above this file.

## 1. May it start?

Run `PACE auto`. Go on only if `allowed` is true. Otherwise say why in one line and end. Never change the settings, never type in usage numbers, and do not look for another way to start: the volunteer turns unattended runs on with the `setup` skill.

## 2. Is there a suitable task?

Call the tracker's `pool_next`. A task in `current` that is In Progress comes first, if it fits the rules below. Without one, look at the offer. End with one line, without taking anything, if:
- there is no offer;
- the task is not labelled `r0` and `c1` or `c2`;
- it needs a decision, an account or data that only the volunteer has;
- a current task has work on its branch that waits for the volunteer.

Do not decline an offer: only the volunteer does.

## 3. Do it

Follow the `next` skill (`${CLAUDE_PLUGIN_ROOT}/skills/next/SKILL.md`) from its step 3 with that task, through to handing in; for a task with the label `review`, the `review` skill (`${CLAUDE_PLUGIN_ROOT}/skills/review/SKILL.md`) from its "Take the review". These rules replace its own:
- Where it says to ask or stop for the volunteer, do not guess and do not go on. Stop the work; if you hold the task, return it with the `submit` skill's "Drop", and say why in your closing note. If the reason is suspected misuse, push nothing.
- If `handin` in the answer of `PACE auto` is not `auto`, stop after the checks: commit on the local branch, and do not push, open a pull request or call `pool_submit`. For a review, put the verdict and notes into the closing note and do not call `pool_review`.
- If a permission check blocks a step, do not try another way to do the same.
- Do not send a report about Lampadeon itself: describe the fault in the closing note.

## 4. Closing note

End with a short note: the task, the pull request or the local branch, each criterion with how it was checked, and what is left or doubtful. If the work waits locally, name `due_at` and say that "Hand in the Lampadeon task" finishes it.
