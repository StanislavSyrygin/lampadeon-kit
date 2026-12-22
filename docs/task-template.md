---
status: active
audience: curators, task authors
covers:
---

# How to write a task

A task's description is also its prompt. A volunteer may paste it into an AI chat, open it in a coding agent, or let the plugin read it, so it has to make sense with nothing else around it.

## Template

```markdown
**Goal.** One sentence: what will be true when this is done, and for whom.

**Context.** What the person needs to know and cannot find quickly. Links to read first.

**Where.** Repository and base branch. Paths that may change.

**Steps.** Only where the order or the method matters.

**Done when.**
- A statement that can be checked with yes or no.
- Check command: `npm test`

**Hand in.** A pull request / a document link / a comment.

**Out of scope.** What not to touch, even if it looks wrong.

Risk R0 · Complexity C1 · Model: any
```

The "Done when" lines also go into the tracker's checklist, one item each.

## Size and class

| Complexity | For one person with an AI tool | Return to the pool after |
|---|---|---|
| C1 | Under an hour, one or two files | 24 hours |
| C2 | One or two hours, one part of the project | 3 days |
| C3 | A day, several parts | 7 days |
| C4 | Longer: split it if you can | 7 days |

| Risk | Meaning |
|---|---|
| R0 | Public material, easy to undo: texts, translations, tests |
| R1 | Code that a review catches before anyone is affected |
| R2 | Touches users, money, accounts or an organisation's data formats |
| R3 | Secrets, personal data, production. Not for the volunteer pool |

In the tracker the classes are labels: one of `r0`–`r2` and one of `c1`–`c4`. A task without both is not offered to anyone. Set the assignee to `pool` to publish it. The classes and times are a first version.

## Before publishing

1. Could a stranger do it from this text alone?
2. Can the reviewer check every "Done when" line without asking the author?
3. Is it free of personal data, credentials and links that only you can open?
4. Is it one change? If the goal needs an "and", make two tasks.

## Example

> **Goal.** Visitors who read Catalan can use the site's volunteer form in Catalan.
>
> **Context.** Texts live in one JSON file per language; `en.json` is the source.
>
> **Where.** `example/site`, branch `main`. Only `content/ca.json`.
>
> **Done when.** Every key of `en.json` exists in `ca.json`; links and `{placeholders}` are unchanged; a Catalan speaker can read it without the English text. Check command: `npm test`.
>
> **Hand in.** A pull request.
>
> **Out of scope.** Changing the English text.
>
> Risk R0 · Complexity C1 · Model: any
