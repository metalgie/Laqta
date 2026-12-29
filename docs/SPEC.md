# Laqta: the spec

<!-- What this file is for: the one-page agreement on what Laqta is. Change it only by a pull request that says why. -->

**Written:** 2026-12-29. **Status:** approved 2026-12-29.

## What it is

Laqta captures your screen, lets you point at things and explain them by voice, text or drawing,
and packages the result so an AI agent understands what you mean without wasting tokens.

## The problem it solves

Screenshot tools take too many steps, have weak markup, and lose old captures in a folder. When you
show a bug to an AI, your explanation is either typed separately or stuck inside the picture, where
it costs more to read and is easier to misunderstand.

## Who uses it

First, its owner, debugging apps with AI agents every day. Later, the public: mostly people who
work with AI agents. One person per computer; no accounts.

## Where it runs

Windows 11 first, on tools that leave a Mac version possible. It is a desktop app and works
offline, after a one-time download of the voice model.

## Version 1 does

- A keyboard shortcut captures a selected area or the whole screen.
- An editor window opens at once with the picture. The rest of the PC stays usable, and clicking
  elsewhere cancels nothing.
- Clicking a spot adds a numbered pin and starts recording; clicking the next spot starts the next
  pin. The microphone is off until a spot is clicked.
- Spoken English becomes text beside its pin, on this PC, while you are still talking. The text can
  be corrected as it appears, or typed instead.
- Pressing the shortcut again adds another picture to the same note.
- Arrows, boxes and highlights can be drawn on a picture.
- Everything is saved as you go.
- One button saves the note as a folder (text and pictures) and copies the text, with the picture
  locations, ready to paste to an AI agent.
- A capture and its recordings can be deleted, and the space captures use is shown.

## Not yet (explicitly out of version 1)

- Version 1.1: hiding private parts of a picture; history with search.
- Later: screen recording; a Mac version; agents fetching captures directly; spoken languages
  other than English.
- Not planned: a Wispr Flow connection. Notes are ordinary text boxes, so it can still type there.

## Done looks like

While debugging, I capture two screenshots, pin and explain three things by voice, press copy, and
paste into Claude. Claude understands the problem without asking what I meant. During all of it, I
can still click around the app I am debugging.

## Data

Pictures, notes and voice recordings are stored on this PC only. They may show code, passwords or
other people's data, so Laqta never uploads them. They leave the PC only when the user shares them.
Recordings are kept until the user deletes them. Version 1 has no backup of its own.

## Integrations

None that need an account or key. It uses the screen, the microphone, the clipboard and a voice
model that runs on the PC. The hand-off is for agents that can open files on the same PC.

## Money, licence, publishing

Free and open source under GPL 3.0; every component must be compatible with it. The one exception is
the voice model, which has NVIDIA's own licence and is downloaded separately (ADR 2). The GitHub
repository has been public since 2026-12-29. Commits show `metalgie` and a no-reply email.

## Risks, in order

1. On-PC voice may be too slow or may mishear technical words. **Proved on the owner's PC** without
   using the graphics card (ADR 2). Still to be tried on an ordinary, slower PC.
2. The package may not be clearer or cheaper for an AI than a plain screenshot. To be measured.
3. The editor may not open fast enough to feel instant.
4. Until 1.1, secrets in a picture cannot be covered, only cropped out when capturing.

## Open questions

- Where captures are stored, and whether they need a backup. Owner decides before version 1.
- Where the app is downloaded. Owner decides after version 1.
