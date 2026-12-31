---
status: active
audience: contributors
covers: .github/checks/**, .github/workflows/**
---

# Repository checks

Every pull request runs `PR checks` (the rules below) and `CI` (the tests on Linux and Windows, and `claude plugin validate`). Errors fail the run; warnings show as annotations.

| Check | Fails | Warns |
|---|---|---|
| `pr-body` | More than 800 characters (attribution, footer, `AI run:` and `Architecture checkpoint:` not counted); not in English; code changed without `Test strategy:` | No `Architecture checkpoint:` |
| `pr-size` | More than 1000 added lines, tests not counted | More than 500 |
| `size` | A source file over 40 KB; a document over 20 KB | A source file over 20 KB; a document over 10 KB |
| `tests` | A source file changed and no test did, unless the description says `Test strategy: none — <why>` | — |
| `language` | An added line with Cyrillic outside `code`, «…», "…" or a quote block | — |
| `docs` | A path that a document `covers:` changed and the document did not, without `Docs-Unaffected: <reason>`; a changed document in `docs/` without frontmatter (`status`, `audience`, `covers`) | — |
| `links` | A relative link in a changed Markdown file that points at nothing | — |
| `personal-data` | An added e-mail address outside `lampadeon.org` and example domains | — |
| `secrets` | An added line that looks like a private key or an access token | — |

Tests are exempt from `language` and `personal-data`: they quote examples. The `LICENSE` text is exempt from `pr-size`.

## Running them

Commit first; the checks read the difference between `origin/main` and `HEAD`.

```sh
git fetch origin
VERIFY_PR_BODY="$(cat body.md)" node .github/checks/checks.mjs
npm test
```

The limits are in `LIMITS` at the top of `.github/checks/rules.mjs`.
