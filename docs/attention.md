---
status: active
audience: volunteers
covers: plugins/lampadeon/hooks/**, plugins/lampadeon/skills/pace/scripts/attention.mjs
---

# Attention: how closely you watch the work

| Level | Claude stops for you |
|---|---|
| `trust` (default) | Only for access, keys, payments and anything outside the task's repository |
| `result` | Also before anything is sent: you see the changes, the checks, its doubts and the pull request's text |
| `decide` | Also before the work: you see the plan and the choices that matter, with options |

You choose a level during setup. Later, just say so: "Show me the result before you send it from now on". For one task: "Do a Lampadeon task, but show me before you send it". The settings then stay as they are. For a review the same level decides whether the verdict goes out at once or you give it yourself.

On `result` and `decide`, ask for changes, or make them yourself in the task's branch and say so. New commits are shown to you again before they are sent.

## What holds the work back

In Claude Code this is not only an instruction to the model. The plugin checks each push of a task's branch, each pull request from it, and each hand-in to the tracker, and refuses until the result was shown and you have written something after that. A commit and its push in one command are refused too: you could not have seen that commit. It cannot tell a yes from a no; Claude has to. It is a guard against haste, not against a program that means to get around it. Pushes in your other projects are not touched. When Claude is about to choose a less watchful level, Claude Code asks you to confirm it.

In Codex there is no such check yet, only the instruction.

[Unattended runs](auto.md) hand in only on `trust`. On `result` they prepare the work and leave it for you; on `decide` they do not start.

The level stays on your computer, in `~/.lampadeon`. The tracker does not learn it.
