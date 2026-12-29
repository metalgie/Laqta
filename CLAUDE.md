# Laqta: guide for Claude

Laqta captures the screen, lets the user point and talk, and packages it for an AI agent. The owner
is **new to coding**: explain why before what, in plain words. Ask one question at a time, with
answers to pick from.

## Read first

- `docs/SPEC.md`: what we are building. `docs/ARCHITECTURE.md`: the map.
- GitHub Issues and the project board: what is next. There is no other list.
- `CONTRIBUTING.md`: the loop, parts, autopilot and review levels. `docs/adr/`: why things are so.

## Commands

- Run the app: `pnpm tauri dev`
- Format: `pnpm format`. Lint: `pnpm lint`. Test: `pnpm test`.
- Audit: `pnpm audit --audit-level high` and `cargo deny --manifest-path src-tauri/Cargo.toml check`
- Use `pnpm exec <tool>`, not `npx`: npx cannot find pnpm's tools here.
- On a new Rust version, let one Rust command finish before starting others; parallel downloads break it.

## Non-negotiable

- Captures, notes and recordings never leave the PC, and never go in git: this repository is public.
- The microphone is off until the user clicks a spot.
- Test first. Small pull requests. Never push to `main`.
- Nothing is done without proof: a run, a screenshot or a green check. Never hide a command's failure.
- Every finished change is reviewed before the next starts.
- New dependencies must be compatible with GPL 3.0. The voice model is the one exception (ADR 2).
- Commits use `metalgie` and the no-reply address set in this repository. Never the owner's email.

## Skills

| moment                                                                        | skill             | scope                                               |
| ----------------------------------------------------------------------------- | ----------------- | --------------------------------------------------- |
| a part is finished                                                            | `code-review`     | level from CONTRIBUTING.md; no agents without a yes |
| a part touched outside input, storage, secrets, a dependency, another program | `security-review` | the part's diff                                     |
| before a release                                                              | `security-review` | everything since the last release                   |

## Where things go

- `dist/` and `src-tauri/target/`: build output. `models/`: voice models. `private/`: real test
  captures and recordings. `tmp/`: temporary files. Git ignores all of them.
