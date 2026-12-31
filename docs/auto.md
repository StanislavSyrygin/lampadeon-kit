---
status: active
audience: volunteers
covers: plugins/lampadeon/skills/auto/**
---

# Unattended runs

The plugin can do a task by itself, on a schedule you make, when your weekly limit has room. It is off until you turn it on. It is new and has not been used for a real task yet.

## Before you turn it on

**The risk is yours.** Your AI provider's terms decide whether your plan allows unattended runs, and the provider may limit or block an account. Anthropic, for example, says its plans' limits [assume ordinary, individual usage](https://code.claude.com/docs/en/legal-and-compliance). Read your plan's terms first. Lampadeon cannot answer for the provider or restore an account.

A run also uses your limit while you are away. The room is checked at the start only: a task that turns out large can use more than expected.

## What a run does

1. Checks the [pace](pacing.md). It goes on only if your limit was read automatically and leaves room.
2. Takes one task of the lowest risk (R0) and small size (C1 or C2), or goes on with yours if it is such a task.
3. Does it in a clone of the task's repository, on the branch `lampadeon/<key>`, and checks it.
4. On the [attention level](attention.md) `trust`, opens the pull request and reports to the tracker. On `result` the work waits on the local branch for you to look at; the task's time, 1 to 3 days, runs meanwhile. On `decide` a run does not start, because nobody is there to agree to a plan.

It asks nothing. Where it would need your access, a decision or something outside the repository, it returns the task with a note. The task may be a review of someone else's work of the same size. Another person reviews every pull request before it is merged.

## Turn it on in Claude Code

Tell Claude in the desktop app, in a session on this computer: "Turn on Lampadeon runs on a schedule". It asks for your yes and makes the scheduled task. By hand: say yes in `/lampadeon:setup`, then in the **Code** tab open **Scheduled** and make a task that runs [only on this computer](https://code.claude.com/docs/en/desktop-scheduled-tasks).

- Instructions:
  > Use the lampadeon:auto skill for one unattended run. For the task it takes, you may clone its repository into this folder, push the branch lampadeon/&lt;key&gt; to that repository or my fork of it, and open one pull request there.
- Folder: one you keep for Lampadeon only.
- Schedule: daily, or hourly. A run without room ends at once, but reading the skill costs a little of your limit each time.
- Permission mode: **Auto**. Do not use a mode that skips all permission checks.

Click **Run now** once and watch the first run: if it stops at a permission question, later runs would too. The app has to be open and the computer awake.

## Turn it off

Pause or delete the scheduled task. To block runs from any schedule, tell Claude "Turn off Lampadeon runs on a schedule".
