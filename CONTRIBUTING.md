# Contributing

What this file is for: how a change is made, from idea to main.

## The loop

1. Pick an issue from the board's Next column. If there is none, write the issue first.
2. Branch from `main`: `feat/<slug>`, `fix/<slug>`, `docs/<slug>` or `chore/<slug>`.
3. Write a failing test, then the change, then see the test pass.
4. Run `pnpm format`, `pnpm lint` and `pnpm test`.
5. Open a pull request that says what and why, with `Fixes #<issue>`.
6. CI must be green and the change reviewed. The session then squash-merges it itself; the owner
   never has to click Merge. Releases always wait for the owner's word.

## Parts and sessions

- Work goes in parts of two to three hours, each in its own session. The coordinating session reads
  each part's diff and tells the owner what happened before the next part starts.
- **Autopilot is on** (owner's pick, 2026-12-29). Sessions keep going part by part. They stop for a
  password or secret, money, the repository's visibility, another machine, deleting data, anything
  public such as a release, or a product choice.
- The same check failing the same way twice means stop and change the approach.

## Reviews

Every finished change is reviewed with the `code-review` skill before the next starts. The level
depends on size (`git diff --stat`) and on whether the code is sensitive: file operations, security,
stored data, a protocol between programs, or money.

|           | small (under 50 lines, one file) | medium | large (over 500 lines or 10 files) |
| --------- | -------------------------------- | ------ | ---------------------------------- |
| sensitive | high                             | max    | max                                |
| ordinary  | medium                           | high   | max                                |

- A fix round runs one level lower, never below medium. After two fix rounds that still find
  problems, stop and tell the owner. A Markdown-only change needs no review.
- Each finding gets a failing test and a fix, or a written reason why it needs no change.
- Reviews run in the session, without extra agents, unless the owner says yes for that round.
- `security-review` runs on any part that touches outside input, stored data, secrets, a dependency
  or another program, and on everything before each release. Laqta is offline and single-user, so it
  does not run before every merge.

## Rules

- Small pull requests: a few hundred lines.
- A rule worth keeping is a lint, a test or a CI step.
- One home per fact: work in Issues, decisions in `docs/adr/`, the map in `docs/ARCHITECTURE.md`,
  intent in `docs/SPEC.md`.
- Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`, `test:`), signed off with `git commit -s`.
- Dates are absolute: `2026-12-29`.
- Real captures and recordings never go in git. Keep test ones in `private/`, which git ignores.
