# A check: a script's steps in the app, with no voice or video

## Problem

The only way to know that a script still works in the app is to compose it: minutes of recording, voice and render.

## Change

- `CONTEXT.md` first: **check** (a run whose only phase, **check**, replays a script's steps in the app with no
  capture, voice or video), and a run is one compose or one check.
- The composer gets the `check` phase: the integration replays the script; its result says each step's time and
  whether it worked, and where it failed.
- `flow-reel check <script>` starts one, with `--detach`, the same exit codes as `compose`; `runs`, `watch`, `wait`,
  `cancel` and the studio's Runs page show it as a check. It takes a turn at heavy work and publishes nothing.

Story decision 001.

## Left for the ticket pass

- Which image a check uses (the cloud image is enough).
- Whether gates and `interrupt` hold a check like a compose.

## Done when

- `flow-reel check reels/quick.reel.ts` ends done in about the script's length, with no reel written.
- A script whose button is renamed ends failed at that step, exit 1, and the journal says which.
- The Runs page lists both as checks.
