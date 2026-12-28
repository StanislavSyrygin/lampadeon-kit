---
status: active
audience: volunteers
covers: plugins/lampadeon/skills/auto/**
---

# Unattended runs

The plugin can start a task by itself, on a schedule you make, when your weekly limit has room. It is off until you turn it on. It is new and has not been used for a real task yet.

## Before you turn it on

**The risk is yours.** Your AI provider's terms decide whether your plan allows unattended runs, and the provider may limit or block an account. Anthropic, for example, says its plans' limits [assume ordinary, individual usage](https://code.claude.com/docs/en/legal-and-compliance). Read your plan's terms first. Lampadeon cannot answer for the provider or restore an account.

A run also uses your limit while you are away. The room is checked at the start only: a task that turns out large can use more than expected.

## What a run does

1. Checks the [pace](pacing.md). It goes on only if your limit was read automatically and leaves room.
2. Takes one task of the lowest risk (R0) and small size (C1 or C2), if you have none in progress and the folder is a clean clone of the task's repository.
3. Does it on the local branch `lampadeon/<key>` and leaves you a note.

It never pushes, opens a pull request or hands in. You look at the work, then run `/lampadeon:submit`, or `/lampadeon:submit drop` to return the task. The task's time runs meanwhile, 1 to 3 days, so look at the notes daily.

## Turn it on in Claude Code

1. Run `/lampadeon:setup` and say yes to unattended runs.
2. In the desktop app's **Code** tab open **Scheduled** and make a new task that runs [only on this computer](https://code.claude.com/docs/en/desktop-scheduled-tasks).
   - Instructions: `Use the lampadeon:auto skill for one unattended run.`
   - Folder: a clone of the repository you help with, used for nothing else.
   - Schedule: daily, or hourly. A run without room ends at once, but reading the skill costs a little of your limit each time.
   - Permission mode: **Accept edits**. Do not use a mode that skips all permission checks.
3. Click **Run now** once and answer the permission questions, choosing "always allow" where you agree. Otherwise later runs stop at them.

The app has to be open and the computer awake.

## Turn it off

Pause or delete the scheduled task. To block runs from any schedule, say no in `/lampadeon:setup`.
