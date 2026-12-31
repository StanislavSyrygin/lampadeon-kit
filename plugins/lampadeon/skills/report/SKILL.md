---
name: report
description: Report that something in Lampadeon itself is broken - the plugin, the tracker or the site. Use when the volunteer says so, or agrees to report a failure of these that you met during a task.
argument-hint: "[what is broken]"
---

Report a fault of Lampadeon itself, so that it becomes a task for the people who look after it. A fault of the project a task belongs to is not one: it goes into that task's report. Speak the volunteer's language, write the report in English. What they said, if anything: $ARGUMENTS

1. A security hole does not go here: ask the volunteer to write to info@lampadeon.org, and stop.
2. Gather what you know from this session: what was done, what was expected, what happened, the exact error, the plugin's version (`version` in `.claude-plugin/plugin.json` of the plugin's folder), the operating system, and the task it happened on. Ask only for what is missing and matters.
3. Take out keys, personal data, the volunteer's plan and usage, names of folders and private projects.
4. Show the text and ask for a yes: it leaves the computer, and other people read it.
5. Call the tracker's `pool_report` with `summary` (the problem in one line), `details`, and `about` (the task's key, if there is one). If the tracker does not know the tool, say so and stop.
6. Tell them the number of the new task. Then go back to what you were doing.
