# 3. Watch the keyboard for the Print Screen key

**Date:** 2026-12-29. **Status:** accepted.

## Context

The capture bar opens with Print Screen. A program normally asks Windows for a shortcut, and Windows
tells it when the keys are pressed. For Print Screen, Windows says yes and then does something else: on
version 24H2 its own snipping tool still opens, and on the owner's PC (build 26300), with Windows' switch
for that tool off, nothing happens at all. Laqta cannot tell that anything is wrong. In the same test on
the owner's PC, a program that watched the keyboard did see the key.

## Decision

Laqta watches the keyboard for Print Screen, with the `handy-keys` library (MIT). A press of that key
alone opens the bar and reaches no other program. The other shortcuts are still asked for the normal way.

## Consequences

- Nobody has to change a Windows setting first.
- While Laqta runs, every key press passes through the library in Laqta's memory. Laqta gets only Print
  Screen from it; no other key is kept, stored or sent. This must stay so.
- The library also watches mouse buttons, and wakes up a hundred times a second to see if it must stop.
  Issue 18, the ordinary PC, must check that this costs nothing worth noticing.
- Windows shows no keys to such a program while a program run as administrator is in front, and a
  full-screen Remote Desktop keeps them (issue 21). There, Print Screen does what it does without Laqta.
- Tauri must not ask for raw keyboard input (`device_event_filter` in `src-tauri/src/lib.rs`): with it, the
  library sees no keys while Laqta's own window is in front, and every second press is lost.
- `unsafe` Rust stays forbidden in Laqta's own code; the library contains what is needed.
