# Working in this repository

- The repository is public and in English, commits and pull requests included. Answer a person in the language they write in.
- Say "volunteer", not "donor": people do the tasks themselves with their own AI tools and give away no tokens or limits.
- Lampadeon does not run a model for a volunteer, and does not ask for or store their AI credentials. Usage percentages and plan details stay on the volunteer's computer. Volunteers are promised this in [docs/install.md](docs/install.md) and [docs/pacing.md](docs/pacing.md).
- Keep keys, personal data and anything internal to Lampadeon out: git history keeps what a later commit removes.
- A change under `plugins/lampadeon/` needs a new `version` in its `plugin.json`: an installed plugin stays on its version until that number changes.
- Claude Code and Codex read the same skills, and `${CLAUDE_PLUGIN_ROOT}` may stay unfilled outside Claude Code. That is why each skill that runs the script says what to do when the path is still a placeholder.
- Before a pull request, commit, then run what [docs/checks.md](docs/checks.md) lists. After a change to the plugin, also run `claude plugin validate plugins/lampadeon`, and the changed command itself: `node plugins/lampadeon/skills/pace/scripts/pace.mjs check` works without a tracker.
