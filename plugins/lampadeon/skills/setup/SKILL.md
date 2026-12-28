---
name: setup
description: Set up Lampadeon on this computer - check the tools, sign in to the tracker, choose how fast Lampadeon tasks may use the weekly limit.
disable-model-invocation: true
allowed-tools: Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" *) Bash(node --version) Bash(git --version) Bash(gh auth status)
---

Set up Lampadeon for this volunteer. Speak the volunteer's language and keep it short. The commands below name the plugin's folder. If that path still shows `${CLAUDE_PLUGIN_ROOT}`, use the plugin's own folder instead: the one that holds `skills/`, two levels above this file.

1. Check the tools: `node --version` (20 or newer), `git --version`, `gh auth status`. If one is missing, say what it is for (Node.js runs the pacing script, `gh` opens pull requests) and link its official download page. Do not install anything without a yes.
2. Check the tracker: call the tracker's tool `whoami`, from the plugin's server `tracker` or from the volunteer's own connector to tracker.lampadeon.org; either will do. If neither is connected, ask the volunteer to sign in and try again: in Claude Code with `/mcp`, then `plugin:lampadeon:tracker`; in Codex with `codex mcp login tracker` in a terminal. Tell them which participant they are signed in as.
3. Show the current settings: `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" config`
4. Ask which strategy they want, with these explanations:
   - `cautious` (default): only when usage is at least 10 points below an even weekly pace. Lampadeon takes up to 10% of the week.
   - `even`: up to the even pace. Up to 20% of the week.
   - `active`: up to 20 points above the even pace. Up to 40% of the week. Your own work may run short before the reset.
   - `remainder`: only in the last 36 hours before the weekly reset. Up to 30% of the week.
5. Save: `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" config strategy=<name>`. A different share goes in as `share=<percent>`.
6. Try it: `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" check`. If the answer has `signed_out`, ask the volunteer to run `claude auth login` in a terminal, then check again. If the verdict is still `unknown`, the plan's usage cannot be read here; explain that they will be asked for two numbers from `/usage` instead.
7. Ask whether Lampadeon may also start tasks by itself, on a schedule they make. It is off by default, and no answer means no. Before they decide, tell them all of this:
   - The terms of their AI provider decide whether their plan allows unattended runs. They confirm that it does, and the risk of a limited or blocked account is theirs.
   - A run uses their limit while they are away. It takes only small tasks of the lowest risk and never hands anything in without them.

   Only after a clear yes run `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" config auto=on`, and link https://github.com/StanislavSyrygin/lampadeon-kit/blob/main/docs/auto.md for making the schedule. On a no, `config auto=off`.
8. Finish with one line: the `next` skill of this plugin takes a task (`/lampadeon:next` in Claude Code).

Usage numbers and settings stay in `~/.lampadeon` on this computer. Never write them to the tracker, a pull request or anywhere else.
