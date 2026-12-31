---
name: setup
description: Set up Lampadeon on this computer, or change its settings - the tools, the sign-ins, how fast tasks may use the weekly limit, how closely they watch the work, runs on a schedule. Use when the volunteer asks to connect to, set up or change Lampadeon.
allowed-tools: Bash(git config user.name) Bash(git config user.email) Bash(node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs" *) Bash(node --version) Bash(git --version) Bash(gh auth status) mcp__plugin_lampadeon_tracker__whoami
---

Set up Lampadeon for this volunteer. Speak their language, keep it short, and do the steps yourself.

`PACE` below stands for `node "${CLAUDE_PLUGIN_ROOT}/skills/pace/scripts/pace.mjs"`. If that path still shows `${CLAUDE_PLUGIN_ROOT}`, use the plugin's own folder instead: the one that holds `skills/`, two levels above this file.

If they only want to change one setting, change it and stop.

## 1. Check

- `node --version` (20 or newer), `git --version`, `gh auth status`. If a tool is missing, say what it is for (Node.js runs the pacing script, `gh` opens pull requests) and install it only after a yes.
- The tracker's tool `whoami`, from the plugin's server `tracker` or from the volunteer's own connector to tracker.lampadeon.org; either will do. If neither is connected, start `claude mcp login plugin:lampadeon:tracker` for them (in Codex `codex mcp login tracker`); they sign in on the page that opens. Never ask for a password or token.
- `PACE check`. If the answer has `signed_out`, start `claude auth login` for them. If the verdict is still `unknown`, the plan's usage cannot be read here: tasks started by hand still work, runs on a schedule do not.

## 2. Ask once

Show the current settings (`PACE config`) and put everything into one message. Offer the defaults, so that one "yes" is enough:

1. **Pace: `cautious`.** Lampadeon takes up to 10% of the week, and only when usage is at least 10 points below an even pace. The others: `even` (up to 20%, up to the even pace), `active` (up to 40%, up to 20 points above it; their own work may run short), `remainder` (up to 30%, only in the last 36 hours before the reset).
2. **Attention: `trust`.** Claude does the whole task, opens a pull request from their GitHub account and reports to the tracker, and asks only about access, keys, payments and things outside the task's repository. The others: `result` (they see the result and say yes before anything is sent), `decide` (they also agree to a plan before the work, and make the choices that matter). On every level the pull request is public if the repository is, its commits are signed off in their name, and they answer for the change as its author. The pull request and the tracker name the model, the reasoning level, the tokens and the time the task took. Another person always reviews it before it is merged.
3. **Runs on a schedule: off.** If they want them, say all of this first: the terms of their AI provider decide whether their plan allows unattended runs; they confirm that it does, and the risk of a limited or blocked account is theirs; a run uses their limit while they are away. On `result` a run prepares the work and leaves it for them to look at; on `decide` there are no runs.

4. **Name.** Say which name and address their commits would show (`git config user.name`, `git config user.email`) and which GitHub account opens the pull requests: both are public in a public repository, whatever they are called in the tracker. If they would rather work without their real name, they give a nickname, and you save it with their GitHub `noreply` address (`gh api user --jq '"\(.id)+\(.login)@users.noreply.github.com"'`) in a file of its own: `git config --file ~/.lampadeon/gitconfig user.name <nickname>`, the same with `user.email`. The next skill uses that file in every clone it works in; never change their `--global` settings. What their GitHub profile shows, only they can change. In the tracker they choose a nickname, a real name or a code on https://tracker.lampadeon.org/me.

No answer to a point is not a yes to it. `trust` and runs on a schedule need a clear yes.

## 3. Save

`PACE config strategy=<name> attention=<trust|result|decide> auto=<on|off>`. A different share of the week goes in as `share=<percent>`.

If they turned the schedule on, offer to make it: a task that runs on this computer, daily, in the folder they keep for Lampadeon, in the permission mode Auto, with the instructions given in https://github.com/StanislavSyrygin/lampadeon-kit/blob/main/docs/auto.md. If you have no tool for it here, link that page.

## 4. Finish

Tell them as whom they are signed in to the tracker, and that "Do a Lampadeon task" is all they need to write from now on, in the permission mode Auto if they do not want to confirm each step.

Usage numbers and settings stay in `~/.lampadeon` on this computer. Never write them to the tracker, a pull request or anywhere else.
