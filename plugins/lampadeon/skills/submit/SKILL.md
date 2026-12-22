---
name: submit
description: Hand in the current Lampadeon task as a pull request, or return it to the tracker with "drop".
argument-hint: "[drop]"
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" *)
---

Hand in the Lampadeon task being worked on. Speak the volunteer's language. Argument: $ARGUMENTS

`PACE` below stands for `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs"`. The task key is in the branch name, `lampadeon/<key>`. If the branch has another name, ask which task this is. Read the task with the tracker's `task_get`; it must be In Progress.

## Hand in

1. Go through the task's checklist and acceptance criteria one by one. Run its check command and the repository's tests. If something fails, say so and fix it, or ask the volunteer; do not hand in failing work as finished.
2. Look at the whole diff against the default branch. Remove anything outside the task. There must be no keys, tokens, personal data, or paths from the volunteer's computer.
3. Show the volunteer the changed files, the check results, and the pull request's title and text. Ask for a yes: the pull request is public if the repository is.
4. Commit, push the branch (to the volunteer's fork when they cannot push to the repository), and open the pull request with `gh pr create --title ... --body-file ...`. Follow the repository's own template and rules. The title starts with the task key. The text says what changed and why, how it was checked, and which AI tool was used.
5. In the tracker: `comment_add` with the pull request's link and the check results, then `task_transition` to In Review. If the tracker refuses, report the rule it names. Do not close the task and do not merge: another person reviews it.
6. `PACE finish <key>`, with `--used` and `--resets` if they were typed in at the start.
7. Give the volunteer the pull request's link.

## Drop

With the argument `drop`:

1. If there is work worth keeping, offer to push the branch, so the next person can continue from it.
2. `comment_add`: what was done, what is left, and the branch if it was pushed. Then `task_transition` to Selected.
3. `PACE drop <key>`. Do not delete the volunteer's local branch.

Never put usage percentages or the volunteer's plan in the pull request or the tracker.
