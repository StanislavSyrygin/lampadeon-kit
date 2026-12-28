---
name: pace
description: Show whether the weekly limit leaves room for a Lampadeon task now, and when it next will. Use when the volunteer asks about their Lampadeon pace, reserve or limits.
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" *)
---

Run `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" check` and explain the result in the volunteer's language, in two or three sentences. If that path still shows `${CLAUDE_PLUGIN_ROOT}`, use the plugin's own folder instead: the one that holds `skills/`, two levels above this file.

- `go`: there is room. Name the reserve: how many points usage is below the line.
- `wait`: give the reasons, and `next_start` in the volunteer's local time. That time assumes no other usage until then.
- `unknown`: the usage could not be read. If `signed_out` is true, the `claude` command is not signed in, even if the desktop app is: suggest running `claude auth login` in a terminal and checking again. Otherwise, or if they prefer, ask for the weekly percentage and the reset date and time, which `/usage` in Claude Code and `/status` in Codex show, and optionally the 5-hour percentage. Then run the same command with `--used <percent> --resets <YYYY-MM-DDTHH:MM> --session <percent>`. Never guess these numbers.

If the volunteer wants to change the strategy or share, run `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" config strategy=<cautious|even|active|remainder> share=<percent|default>`.

A task's cost is the change in the weekly percentage between its start and end, so other work done at the same time is counted in. Say so if a number looks too high.

Usage numbers stay on this computer. Never write them to the tracker or a pull request.
