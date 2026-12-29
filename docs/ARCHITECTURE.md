# Architecture

The one map of how Laqta is put together. Rewrite it when the shape changes; never append to it.

## The pieces

- **The window** (`src/`): React and TypeScript. It draws what the user sees. It cannot touch files,
  the screen or the microphone itself; it asks the Rust half.
- **The Rust half** (`src-tauri/`): talks to the computer. It opens the window today; capture,
  recording, voice-to-text and saving will live here.

## How a capture moves through them

Not built yet. The walking skeleton adds the first path, and this section then describes it.

## Where data lives

Nothing is stored yet. The spec's promise: everything stays on this PC.

## Limits, and what enforces them

| Limit                                                  | Enforced by                                                             |
| ------------------------------------------------------ | ----------------------------------------------------------------------- |
| The window loads only Laqta's own content              | the policy in `tauri.conf.json`, guarded by `src-tauri/tests/config.rs` |
| The window may ask the computer only for listed things | `src-tauri/capabilities/default.json`                                   |
| No raw HTML in the window                              | ESLint                                                                  |
| No unsafe Rust, and no crash-on-error shortcuts        | the lint rules in `src-tauri/Cargo.toml`                                |
| Only GPL-compatible, audited Rust dependencies         | `src-tauri/deny.toml` in CI                                             |
