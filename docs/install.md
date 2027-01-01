---
status: active
audience: volunteers
covers: .claude-plugin/**, plugins/lampadeon/.claude-plugin/**, plugins/lampadeon/.mcp.json, plugins/lampadeon/skills/setup/**, plugins/lampadeon/skills/next/**, plugins/lampadeon/skills/submit/**, plugins/lampadeon/skills/review/**, plugins/lampadeon/skills/report/**
---

# Install and use the plugin

The short way is to let Claude do it: [connect.md](connect.md). This page is the same by hand, and for Codex.

You need Claude Code (the terminal or the **Code** tab of the desktop app) or Codex, [Node.js](https://nodejs.org) 20 or newer, Git, and [GitHub CLI](https://cli.github.com) signed in to your GitHub account. Tracker access is by invitation for now.

## Claude Code: install by link

In a session:

```text
/plugin marketplace add StanislavSyrygin/lampadeon-kit
/plugin install lampadeon@lampadeon
/reload-plugins
```

The same in a terminal:

```sh
claude plugin marketplace add StanislavSyrygin/lampadeon-kit
claude plugin install lampadeon@lampadeon
```

The desktop app then sees the plugin too. You can also ask a Claude Code session, in the desktop app or the terminal, to run these two commands for you; the sign-ins below stay yours. If `/lampadeon:setup` is not offered afterwards, run `/reload-plugins` or start a new session. The line `SSH not configured, cloning via HTTPS` is not an error.

**Sign in to the command.** The `claude` command may be signed out even when the desktop app is signed in, and then the plugin cannot read your weekly limit. Check with `claude auth status` in a terminal; if it says `"loggedIn": false`, run `claude auth login`.

**Turn on updates.** They are off by default for marketplaces like this one: in a Claude Code session run `/plugin`, open **Marketplaces**, choose `lampadeon` and enable auto-update. To update by hand, run this in a terminal and start a new session:

```sh
claude plugin marketplace update lampadeon
claude plugin update lampadeon@lampadeon
```

If a command from this guide is missing, your version is probably older than the guide: update.

## Codex: install by link

In a terminal:

```sh
codex plugin marketplace add StanislavSyrygin/lampadeon-kit
codex plugin add lampadeon@lampadeon
codex mcp login tracker
```

Update with `codex plugin marketplace upgrade lampadeon`. The skills are the same; name one in your message, for example "use the Lampadeon next skill". Codex may ask to let the pacing script use the network: it asks Codex itself for your limits.

The Codex version is new and has not been used for a whole task yet.

## Claude Code: install from a file

If you cannot add a marketplace, download this repository as a ZIP, unpack it, and start Claude Code with the plugin's folder. It has to be named at every start and does not update itself.

```sh
claude --plugin-dir lampadeon-kit-main/plugins/lampadeon
```

## First run

1. In a Claude Code session run `/mcp`, choose `plugin:lampadeon:tracker` and sign in to the tracker. A connector to `tracker.lampadeon.org` from claude.ai has its own sign-in: if `plugin:lampadeon:tracker` is in the list, sign in to it even when the connector is connected. Skip this step only if the list shows the connector alone and it is connected.
2. Run `/lampadeon:setup` (in Codex, ask for the Lampadeon setup skill). It checks the tools and asks once about the pace ([pacing](pacing.md)), how closely you want to watch ([attention](attention.md)), and runs on a schedule. If it cannot read your limit, it says why when it knows; tasks you start yourself still work.

## The loop

| Command | What it does |
|---|---|
| `/lampadeon:next` | Checks the pace, takes a free task that fits your level, does it, checks it and hands it in. Say that you do not want the task and you get another; ask whom it helps and you are told. `/lampadeon:next t12` takes that task |
| `/lampadeon:submit` | Hands in work that is ready: checks it, opens a pull request and moves the task to review |
| `/lampadeon:submit drop` | Returns the task with a note on what was done |
| `/lampadeon:review` | Takes a review of someone else's work, compares it with its task point by point and sends the verdict. From level L2; `/lampadeon:next` may offer you one too |
| `/lampadeon:report` | Reports that the plugin, the tracker or the site is broken. You see the text before it is sent |
| `/lampadeon:pace` | Says whether there is room for a task now, and when there next will be |

Plain words do the same: "Do a Lampadeon task", "Hand in the Lampadeon task". Work in a folder you keep for Lampadeon, or in a clone of the task's repository; in an empty folder Claude makes the clone itself.

By default Claude asks you only about sign-ins, keys, access and payments, and about anything outside the task's repository. To see the result before it is sent, or to agree to the plan first, choose another [attention level](attention.md). To avoid confirming each step, use the permission mode **Auto**: Claude Code then checks the steps itself and stops the dangerous ones.

Nothing starts on its own unless you turn on [unattended runs](auto.md). A task is yours for 1 to 7 days, depending on its size; if you do not submit or return it by then, others can take it. Nobody reviews their own task: it becomes a review for another volunteer, and the team merges what was accepted. If it comes back, Claude Code tells you when it opens: why, and how much time is left. Write "Continue my Lampadeon task". Codex does not tell you by itself; the tracker also writes to your address.

## What leaves your computer

The tracker gets the task's status, your comments, verdicts and reports, and the pull request's link. GitHub gets your branch and pull request. Both also get what the task took: the AI tool, the model, the reasoning level, the number of tokens and the active minutes ([how they are counted](pacing.md#what-a-task-took)). While work of yours waits for its review, the plugin asks the tracker about it each time Claude Code opens, with a token that only tells how that submission went. In the tracker others see the name you chose on [your page](https://tracker.lampadeon.org/me): a nickname, a real name, or only a code.

A nickname there does not change what GitHub shows: your GitHub account, and the name and address in your commits. To work without your real name, keep it out of your GitHub profile, and set a nickname and your GitHub [noreply address](https://docs.github.com/en/account-and-profile/how-tos/email-preferences/setting-your-commit-email-address) in Git. `/lampadeon:setup` shows what your commits carry now and helps to change it.

Your plan, usage percentages, limits, settings and AI credentials go nowhere.
