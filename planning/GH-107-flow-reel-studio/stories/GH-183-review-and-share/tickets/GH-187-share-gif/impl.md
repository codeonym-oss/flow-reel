# GH-187: implementation

## Read first

The check kind (commit 5e6bde4): `src/run/phases.ts`, `src/run/machine.ts`, `src/host/new-run.ts`, `src/host/driver.ts`,
`src/host/compose.ts`, `src/container/protocol.ts`, `src/container/main.ts`, `src/host/queue.ts`, `src/host/retention.ts`.

## Steps

1. Kind `gif`, phase `gif`: phases, machine, journal, queue (heavy). → check: machine and driver unit tests.
2. The container: request `{ phase: "gif" }`, mount `/reel` read-only; `src/composer/media/gif.ts` runs ffmpeg
   (palettegen, paletteuse) at 800/640/480 px. → check: e2e in the image on the example reel: under 10 MB.
3. The host: start a `gif` run for a script whose reel exists; the phase's result is written beside the reel as
   `<script>.gif`. → check: unit test with a fake container.
4. Versions and a reel's state ignore `gif` runs. → check: versions unit test.
5. `flow-reel export <script> --gif` (waits, or `--detach`); the Share tab: "Make a GIF", its run's progress, its size
   when done. → check: by hand.
6. Docs. → check: build.
