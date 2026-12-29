# Architecture

The one map of how Laqta is put together. Rewrite it when the shape changes; never append to it.

## The pieces

- **The window** (`src/`): React and TypeScript. It draws what the user sees. It cannot touch files,
  the screen or the microphone itself; it asks the Rust half.
- **The Rust half** (`src-tauri/`): talks to the computer. It listens for the shortcut and captures
  the screen; recording, voice-to-text and saving will live here.

## How a capture moves through them

1. When the window opens, it asks Rust to send it news (`src/captures.ts`).
2. Alt + Shift + S reaches `src-tauri/src/capture.rs` from any app. It pictures the whole screen the
   mouse is on, before Laqta's window comes forward.
3. The picture goes to `src-tauri/src/desk.rs`, which keeps the latest one and sends it to the window
   as plain dots: making a picture file first would be slower.
4. The window draws it (`src/App.tsx`) and tells Rust, which prints how long it all took.
5. Dragging over the picture keeps only that part (`src/crop.ts`). The whole picture stays in memory, so
   it can come back, until the next capture.

## Where data lives

Nothing is stored yet: the latest picture is only in memory. The spec's promise: everything stays on this PC.

## Limits, and what enforces them

| Limit                                                   | Enforced by                                                                                     |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| The window loads only Laqta's own content               | the policy in `src-tauri/tauri.conf.json`; `vite.config.ts` sends the same one while developing |
| The window cannot leave Laqta's own pages               | the navigation guard in `src-tauri/src/lib.rs`, with tests                                      |
| The window may ask the computer only for listed things  | `src-tauri/build.rs` and `src-tauri/capabilities/default.json`                                  |
| Neither the policy nor the permissions change unnoticed | `src-tauri/tests/config.rs`                                                                     |
| No raw HTML in the window                               | `eslint.config.js`                                                                              |
| No unsafe Rust, and no crash-on-error shortcuts         | the lint rules in `src-tauri/Cargo.toml`                                                        |
| Only GPL-compatible, audited dependencies               | `src-tauri/deny.toml` for Rust, `.github/workflows/ci.yml` for the window                       |

Laqta's version number lives only in `src-tauri/Cargo.toml`.
