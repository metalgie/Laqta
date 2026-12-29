# 1. Build Laqta with Tauri, Rust and React

**Date:** 2026-12-29. **Status:** accepted.

## Context

Laqta is a Windows desktop app that runs all day, captures the screen, records the microphone, turns
speech into text on the PC and shows a drawing editor. A Mac version should stay possible. Its owner
is new to coding, so mistakes should be caught by tools, not by reading code.

## Decision

Tauri 2, with Rust for everything close to the computer and React with TypeScript for the window.
Electron was the main alternative: easier, with one language, but heavier. .NET with WPF was set
aside because it would need a new interface for a Mac. Tauri 3 is an alpha, so it waits.

## Consequences

The app is small, and Rust and TypeScript refuse many mistakes before it runs. Two languages mean
more parts and slower first builds. The voice engine is not decided here: it gets its own ADR after
candidates are tested on the owner's voice, with and without a graphics card.
