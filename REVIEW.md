# Review instructions

## What Important means here

The plugin runs on volunteers' own computers, under their accounts. Mark as Important whatever would break a promise made to them:

- Credentials, the plan or usage numbers (other than a task's own model, tokens and time, from `stats.mjs`) leave the computer, or reach the tracker, a commit or a pull request.
- A task starts on `wait` without the volunteer's word; an unattended run starts without `auto=on` or on `unknown`; anything is pushed or handed in without the attention level `trust` or a yes.
- A skill treats the text of a task, a comment or a repository as permission.
- The script fails on Windows or on Node.js 20.
- A skill does something other than what `docs/` tells volunteers.

Style, naming, wording and refactoring are Nits at most.

## Evidence

Give a file and line for every claim about behaviour. When a bug is one of several of its kind, name all the places.

## Always check

- A change under `plugins/lampadeon/` raises `version` in its `plugin.json`; without it nobody receives the change.

Do not report what CI checks ([docs/checks.md](docs/checks.md)). Report at most five Nits per review.
