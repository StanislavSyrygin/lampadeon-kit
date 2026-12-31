---
status: active
audience: volunteers
covers: plugins/lampadeon/skills/pace/**
---

# Pacing: when a Lampadeon task may start

Your AI plan has a weekly limit, and your own work comes first. Before a task starts, the plugin compares how much of the week has passed with how much of the limit is used.

**The even line.** If half of the week has passed, an even pace has used 50%. Each strategy draws its line relative to that:

| Strategy | Line | Never above | Does not start if the 5-hour window is over | Lampadeon's share of the week |
|---|---|---|---|---|
| `cautious` (default) | even − 10 points | 85% | 40% | 10% |
| `even` | even | 90% | 60% | 20% |
| `active` | even + 20 points | 95% | 80% | 40% |
| `remainder` | closed until 36 hours before the reset | 90% | 60% | 30% |

These numbers are starting guesses; they will change with measurements.

**Example.** The limit resets on Monday at 9:00. It is Thursday, 21:00: 50% of the week has passed, and 42% is used. `cautious` waits, because its line is at 40. `even` has 8 points of reserve, `active` 28.

A task starts when the reserve covers a typical task: the middle cost of your last ten, or 3 points before there are any. With several weekly limits (some models have their own), every one has to allow the task.

## Where the numbers come from

- The script asks the tool you use: Claude Code for its `/usage` report, Codex for its rate limits. No model runs and nothing is spent. Claude Code's report format is experimental and may change.
- If the `claude` command is signed out, the report has no limits, and the plugin says so: run `claude auth login`.
- If the report has no limits for another reason (an API key, some plans, some environments), the answer is `unknown`. The plugin never guesses. You can type the percentage and the reset time in with `/lampadeon:pace`.
- A task's cost is the change in the weekly percentage from its start to its end. Other work done at the same time is counted in. A task that spans a reset gets no cost.

## What a task took

When a task is handed in, a second script counts what it took since its start and writes one line into the pull request, which is public if the repository is. The tracker keeps the same numbers for statistics:

`AI run: claude-code · claude-opus-5-6 (high) · tokens: input 40k, cache write 300k, cache read 4.1M, output 52k · 38 min active`

- The numbers come from the session records your tool keeps on this computer: for Claude Code this session and others on the branch `lampadeon/<key>`, for Codex the sessions opened in this folder or above it. The script reads only names, times and counts, never sends the text anywhere, and leaves out what it cannot find.
- Other work in the same session is counted in. Silence longer than 10 minutes is not active time.
- The reasoning level in Claude Code is the one at the hand-in. Subagents are listed without a level.

## What is stored

`~/.lampadeon/config.json` holds your settings and `~/.lampadeon/ledger.jsonl` the measurements. They stay on your computer: Lampadeon never sees your plan or how much of your limit is used. Delete the folder to forget everything.

For a task you start by hand the rules only advise: you can start against them. An [unattended run](auto.md) obeys them, and never starts on `wait` or `unknown`.
