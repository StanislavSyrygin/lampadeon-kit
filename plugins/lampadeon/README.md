# Lampadeon plugin

For [Lampadeon](https://lampadeon.org) volunteers: people who do tasks for non-profit projects themselves, with their own AI tools.

- `/lampadeon:setup` checks the tools and saves your settings.
- `/lampadeon:next` takes a task from the tracker and starts it with you.
- `/lampadeon:submit` hands it in as a pull request, or returns it.
- `/lampadeon:review` helps you review someone else's task.
- `/lampadeon:pace` tells whether your plan's weekly limit leaves room for a task.
- `lampadeon:auto` is for a schedule you make yourself: it prepares a small task while you are away. Off by default.

It needs Node.js 20 or newer, Git and GitHub CLI, and connects to the Lampadeon tracker at `tracker.lampadeon.org`. Your settings and usage stay on your computer. Installation: [docs/install.md](https://github.com/StanislavSyrygin/lampadeon-kit/blob/main/docs/install.md).
