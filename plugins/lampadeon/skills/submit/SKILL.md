---
name: submit
description: Hand in the current Lampadeon task - check the result, open the pull request and report to the tracker - or return the task. Use when a Lampadeon task's work is finished, or the volunteer asks to hand it in or give it back.
argument-hint: "[drop]"
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" *) Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/stats.mjs" *) Bash(git diff *) Bash(git add *) Bash(git commit *) Bash(git push -u origin lampadeon/*) Bash(gh pr create *) Bash(gh pr checks *) mcp__plugin_lampadeon_tracker__pool_next mcp__plugin_lampadeon_tracker__pool_submit mcp__plugin_lampadeon_tracker__pool_release
---

Hand in the Lampadeon task being worked on. Speak the volunteer's language. Argument: $ARGUMENTS

`PACE` below stands for `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs"`. If that path still shows `${CLAUDE_PLUGIN_ROOT}`, use the plugin's own folder instead: the one that holds `skills/`, two levels above this file. The task key is in the branch name, `lampadeon/<key>`. If the branch has another name, take the key from `current` in the tracker's `pool_next`; ask only if that leaves a doubt. The task must be In Progress there.

## Hand in

1. Go through the task's checklist and acceptance criteria one by one. Run its check command and the repository's tests. If something fails, fix it. If you cannot, drop the task (below); do not hand in failing work as finished.
2. Read the whole diff against the default branch. Remove anything outside the task. If it holds a key, token, personal data or a path from the volunteer's computer, take it out of the commits as well, before anything is pushed; if it was pushed already, stop and tell the volunteer.
3. Run `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/stats.mjs" <key>` in the task's repository: what the task took so far. Use its numbers as they are. If `run` is null or the command fails, use `AI run: <tool> · <your model's id>` as the line and `{"tool": ..., "models": [{"model": ...}]}` as the run, without estimates, and go on: this never holds up a hand-in.
4. Commit following the repository's rules, and write the pull request's title and text. Follow the repository's own template and rules. The title starts with the task key. The text says what changed and why, and how it was checked, and has the `line` from step 3 on a line of its own.
5. Run `PACE attention <key>`. On `trust`, go on. Otherwise show the volunteer the changes file by file, the check results, what you are not sure about, and the pull request's title and text, and say that it is public if the repository is. Then run `PACE show <key>`, ask for a yes, and end your turn. In Claude Code the plugin itself refuses to send anything before their answer; elsewhere it is on you. Only a clear yes counts. If they want changes, make them and show the result again.
6. Push the branch (to the volunteer's fork when they cannot push to the repository), and open the pull request with `gh pr create --title ... --body-file ...`.
7. Wait for its checks with `gh pr checks --watch`. If one fails because of this change, fix it and push again, twice at most; on a level other than `trust` the new commit is shown first, as in step 5. If it still fails, say so in the summary.
8. `pool_submit` with the key, the pull request's link, `run` from step 3 (if the tool has that argument) and a summary: what was done, each criterion with how it was checked, the choices you made, and what is doubtful. If the tracker refuses, report the rule it names. Do not merge: another person reviews it.
9. `PACE finish <key>`, with `--watch <token>` if the tracker's answer has `watch`: then Claude Code tells the volunteer when the work comes back. If it answers that the task was not started here, go on.
10. Give the volunteer the pull request's link and, in two or three lines, what was done and what the reviewer should look at. If the work is returned, they are told when Claude Code opens, and "Continue my Lampadeon task" goes on with it.

## Drop

With the argument `drop`, or when the task cannot be finished:

1. If there is work worth keeping, commit it and push the branch, under the rule of step 5 above, so the next person can continue from it.
2. `pool_release` with a note: what is done, what is left, why it stopped, and the branch if it was pushed.
3. `PACE drop <key>`; the same answer is fine here. Do not delete the volunteer's local branch.

The run line and `run` are the only usage numbers that leave the computer. Never put usage percentages or the volunteer's plan in the pull request or the tracker.
