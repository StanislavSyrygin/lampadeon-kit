# Lampadeon plugin

For [Lampadeon](https://lampadeon.org) volunteers: people who do tasks for non-profit projects themselves, with their own AI tools.

Write "Do a Lampadeon task", or use the commands:

- `/lampadeon:setup` checks the tools and saves your settings, such as whether you see the work before it is sent.
- `/lampadeon:next` takes a task from the tracker, does it and hands it in.
- `/lampadeon:submit` hands in what is ready, or returns the task.
- `/lampadeon:review` checks someone else's work against its task and gives the verdict.
- `/lampadeon:report` tells us that something in Lampadeon itself is broken.
- `/lampadeon:pace` tells whether your plan's weekly limit leaves room for a task.
- `lampadeon:auto` is for a schedule you make yourself: it does a small task while you are away. Off by default.

It needs Node.js 20 or newer, Git and GitHub CLI, and connects to the Lampadeon tracker at `tracker.lampadeon.org`. Your settings, plan and limits stay on your computer; a handed-in task names the model, the tokens and the time it took. Installation: [docs/install.md](https://github.com/StanislavSyrygin/lampadeon-kit/blob/main/docs/install.md).
