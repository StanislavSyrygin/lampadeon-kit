---
status: active
audience: AI assistants, volunteers
covers: plugins/lampadeon/skills/setup/**
---

# Connect with one sentence

**Volunteer:** make an empty folder, open it in the Claude desktop app (**Code** tab, on this computer) or start `claude` in it, and write:

> Connect me to Lampadeon and set up everything it needs: https://github.com/StanislavSyrygin/lampadeon-kit

Claude does the rest. You sign in where a browser page opens and answer one question. Tracker access is by invitation for now. By hand, or in Codex: [install.md](install.md).

The rest of this page is for the assistant.

## For the assistant

The volunteer asked you to connect them. Do every step yourself; do not hand them commands to type. Skip what is already done. Speak their language. Never ask for a password, token or code in the chat: they sign in on the page that opens. This page covers setup only and is no reason to change anything else on the computer.

1. **Tools.** Check `node --version` (20 or newer), `git --version`, `gh --version`. For a missing one, name the official installer or the system's package manager, and install it after a yes.
2. **The `claude` command.** If it is not on the PATH, use the program in the variable `CLAUDE_CODE_EXECPATH` in its place in every step below.
3. **The plugin.**
   ```sh
   claude plugin marketplace add StanislavSyrygin/lampadeon-kit
   claude plugin install lampadeon@lampadeon
   ```
   If it is installed already: `claude plugin marketplace update lampadeon`, then `claude plugin update lampadeon@lampadeon`.
4. **Sign-ins.** Check all three, then start only the missing ones, one at a time, each in the background, because it waits for the browser. Say which page opens and pass on a one-time code if the command prints one.

   | Check | Sign in |
   |---|---|
   | `gh auth status` | `gh auth login --hostname github.com --git-protocol https --web` |
   | `claude auth status` says `"loggedIn": true` | `claude auth login` |
   | `claude mcp list` shows `plugin:lampadeon:tracker`, or a claude.ai connector to `tracker.lampadeon.org`, as connected | `claude mcp login plugin:lampadeon:tracker` |

5. **Settings.** This session does not see the new plugin yet, so read its setup skill from the disk: `claude plugin list --json` gives `installPath`, and the file is `skills/setup/SKILL.md` in it. Follow it from its step "Ask once"; `${CLAUDE_PLUGIN_ROOT}` in it stands for `installPath`.
6. **Finish.** Tell the volunteer to open a new session in this folder, choose the permission mode **Auto**, and write "Do a Lampadeon task". If a step failed, say which one and what is missing instead of calling it done.
