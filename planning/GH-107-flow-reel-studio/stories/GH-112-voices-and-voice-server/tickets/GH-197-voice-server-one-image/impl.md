# GH-197 implementation: the voice server, and one composer image

Decisions: story 001 to 005, ticket 001 to 003.

## Read first

- `docker/Dockerfile` (`cloud` and `full` stages), `docker/tts/worker.py`, `docker/tts/download.py`
- `src/host/engine.ts` (`targetFor`, `imageFor`, `ensureImage`), `src/host/new-run.ts`, `src/host/compose.ts`
- `src/host/cloud-voice.ts`, `src/host/speak.ts`, `src/container/main.ts`, `src/adapters/qwen/voice.ts`
- `test/e2e/image.ts`, `test/e2e/tts.test.ts`, `test/e2e/record.test.ts`, `test/e2e/shards.json`
- `.github/workflows/ci.yml` (e2e job), `.github/workflows/publish.yml` (images job), `scripts/release*.ts`

## Steps

1. `docker/voice/`: `server.py` from `worker.py`: loads the model once, answers `GET /health` and
   `POST /v1/audio/speech` (`input`, `voice`, `language`, `seed`) with a 16-bit WAV, one at a time, and exits after
   30 minutes without a request. `docker/voice/Dockerfile` builds it on Ubuntu 24.04.
   → check: `docker build` works; two requests with the same body give the same bytes.
2. `docker/Dockerfile` is one stage, the old `cloud`. `engine.ts`: one composer image name; `ensureImage` takes the
   image and its Dockerfile.
   → check: unit tests of the engine.
3. `src/host/voice-server.ts`: start, find, wait for, stop and report the server (decision 001). CLI `flow-reel voice
   start|stop|status`.
   → check: unit tests with a fake engine; by hand against the real image.
4. Every voice is called by the run (decision 002): `src/host/voices.ts` (from `cloud-voice.ts`) gains the local
   voice's provider; `speak` starts the server for it; `container/main.ts` voices from `spoken/` only;
   `src/adapters/qwen` goes. `voiceName(settings)` in `settings.ts`.
   → check: unit tests; a compose with `qwen3-tts-0.6b` by hand.
5. Parity (story decision 002): the same three comments through the 0.7.0 image's worker and through the server, on
   this computer. → check: equal samples.
6. Tests: `test/e2e/voice-server.test.ts` replaces `tts.test.ts`; `record.test.ts`'s missing-assets test moves to it;
   `prepareImage("composer" | "voice")`; shards and CI (decision 003); `publish.yml` and `scripts/release*.ts` carry
   both images. → check: CI green on both architectures.
7. Docs: installation, voices, troubleshooting, releasing, README, CONTEXT.

## Risks

- amd64 clips differ between runner CPUs (seen across CI runs), so parity is checked on one machine, never against
  stored hashes.
- The plugin's `preflight.mjs` names `-cloud` for cloud voices: from 0.8 there is no such tag. It changes in a
  plugin-only pull request after this one.
