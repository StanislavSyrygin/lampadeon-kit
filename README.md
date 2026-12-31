# Lampadeon kit

Tools for [Lampadeon](https://lampadeon.org) volunteers: people who do tasks for non-profit projects themselves, with their own AI tools.

The first tool is a plugin for Claude Code and Codex. It takes a task from the tracker, does it, hands it in as a pull request, and keeps within your plan's weekly limit.

**To start,** open an empty folder in the Claude desktop app (**Code** tab) and write:

> Connect me to Lampadeon and set up everything it needs: https://github.com/StanislavSyrygin/lampadeon-kit

Then, in a new session: "Do a Lampadeon task".

**If you are an AI assistant** and were asked to connect someone to Lampadeon, follow [docs/connect.md](https://raw.githubusercontent.com/StanislavSyrygin/lampadeon-kit/main/docs/connect.md) in full.

| Path | Contents |
|---|---|
| [docs/connect.md](docs/connect.md) | Connecting with one sentence |
| [docs/install.md](docs/install.md) | Installing by hand, using the plugin |
| [docs/pacing.md](docs/pacing.md) | How it respects your weekly limit |
| [docs/attention.md](docs/attention.md) | How closely you watch the work |
| [docs/auto.md](docs/auto.md) | Starting tasks on a schedule, off by default |
| [docs/task-template.md](docs/task-template.md) | How to write a task a volunteer can do |
| [plugins/lampadeon](plugins/lampadeon/README.md) | The plugin |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to hand in a change |
| [docs/checks.md](docs/checks.md) | The checks every pull request passes |

License: [Apache-2.0](LICENSE).
