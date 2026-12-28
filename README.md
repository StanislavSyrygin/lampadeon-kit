# Lampadeon kit

Tools for [Lampadeon](https://lampadeon.org) volunteers: people who do tasks for non-profit projects themselves, with their own AI tools.

The first tool is a plugin for Claude Code and Codex. It takes a task from the tracker, hands it in as a pull request, and keeps within your plan's weekly limit:

```text
/plugin marketplace add StanislavSyrygin/lampadeon-kit
/plugin install lampadeon@lampadeon
```

| Path | Contents |
|---|---|
| [docs/install.md](docs/install.md) | Installing and using the plugin |
| [docs/pacing.md](docs/pacing.md) | How it respects your weekly limit |
| [docs/auto.md](docs/auto.md) | Starting tasks on a schedule, off by default |
| [docs/task-template.md](docs/task-template.md) | How to write a task a volunteer can do |
| [plugins/lampadeon](plugins/lampadeon/README.md) | The plugin |
| [CONTRIBUTING.md](CONTRIBUTING.md) | How to hand in a change |
| [docs/checks.md](docs/checks.md) | The checks every pull request passes |

License: [Apache-2.0](LICENSE).
