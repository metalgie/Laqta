# 2. Turn speech into text with Nemotron, run by sherpa-onnx

**Date:** 2026-12-29. **Status:** accepted.

## Context

Speech must become text on the PC, quickly, including technical words. The owner also wants to see
the words while talking and correct them at once. Engines were tried on six short recordings of the
owner's voice, about nine seconds each, on a fast PC, using the processor only. Mistakes were
counted by hand. Six sentences are few, so a difference of one or two mistakes means little.

| Engine                                      | Mistakes | Shows words while talking | Why not                                             |
| ------------------------------------------- | -------- | ------------------------- | --------------------------------------------------- |
| **Nemotron Speech Streaming**               | 2        | yes                       | chosen                                              |
| Parakeet Unified                            | 2        | not tested                | same licence as Nemotron                            |
| Whisper Medium                              | 2        | no                        | text comes after talking                            |
| Whisper Large v3 Turbo                      | 3        | no                        | text comes after talking                            |
| Windows AI Speech (experimental)            | 4        | not tested                | slowest; failed with three of four toolkit versions |
| Windows voice typing (sentences read again) | 6        | yes                       | sends the voice to Microsoft                        |

## Decision

Laqta uses NVIDIA's `nemotron-speech-streaming-en-0.6b`, in the 560 ms version made for sherpa-onnx,
an Apache 2.0 engine with a Rust library. With two threads, the first words appeared about a second
after speech began, the text was complete within 0.2 seconds of the end, and words already shown
never changed. It kept up using under half of one processor core.

The model has the NVIDIA Open Model License, not a GPL-compatible one: NVIDIA may update the terms,
and its rules on acceptable use apply. The owner accepted this on 2026-12-29 as an exception for the
voice model only. The model is never put in this repository or in Laqta's installer; it is
downloaded separately, and its licence is shown first. Laqta's own code stays GPL 3.0.

## Consequences

- Text can be corrected while talking, because new words are only added at the end.
- The model is a 442 MB download. In the test it used about 0.8 GB of memory and loaded in about 1.5
  seconds, so Laqta loads it when a capture opens and unloads it when it has been idle.
- The voice part sits behind one small interface, so Whisper can replace the model if the licence
  changes or a better one appears.
- No engine wrote "Tauri" correctly, so correcting text must be easy.
- Still to be tested: an ordinary, slower PC. Do this before the first public release.
