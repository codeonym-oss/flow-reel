# Implementation: Voices called by the run (GH-196)

## Read first

- `src/host/compose.ts` (runPhase), `src/host/container.ts` (containerArgs, `offline`, `credentials`),
  `src/container/protocol.ts` (MOUNTS, READS), `src/container/main.ts` (voiceFor).
- `src/adapters/cloud/voice.ts` (providers, retries, `toWav`), `src/composer/media/voicing.ts` (previousClips,
  voiceSteps), `src/host/retention.ts` (HEAVY).
- Tests: `test/unit/cloud-voice.test.ts`, `test/unit/container.test.ts`, `test/e2e/cloud-voice.test.ts`.

## Steps

1. **The cloud adapter answers, it doesn't write WAVs.** `cloudVoice(settings, options)` keeps its providers, retries,
   concurrency and errors, and returns the voice's name plus `speak(jobs, save)`, which calls `save(index, audio)` with
   each `SpokenAudio`. `toWav` moves to `src/composer/media/spoken.ts`. → check: the provider tests pass on the saved
   bytes, with no ffmpeg.
2. **The run asks the voice** (`src/host/speak.ts`): from the cue sheet and the reel before, the comments that no earlier
   clip covers and no saved answer covers are asked for, and each answer is written to `spoken/` (decision 001), with
   the key from the run's environment. `previousClips` is exported from `voicing.ts` so the host and the container
   decide the same way. → check: a unit test with a local server: two comments asked, then none on a second call; one
   asked again after its answer is removed.
3. **The container converts offline.** `spoken` joins MOUNTS and READS.voice; `main.ts` gives a cloud voice
   `spokenVoice(voice, MOUNTS.spoken)`, whose `synthesize` converts each saved answer with `toWav`. The voice phase is
   always offline, and `credentials` leaves `PhaseContainer` and `containerArgs`. → check: `container.test.ts`: the
   voice container has `--network none` and no `-e`.
4. **runPhase** speaks before the container, for a cloud voice; the local voice stays as it is until GH-197. `spoken`
   joins HEAVY. → check: unit tests.
5. **e2e** (`cloud-voice.test.ts`): the key is in no container's environment and no run file; an `openai-compatible`
   server on `localhost` answering WAV composes too; a second compose asks nothing. The WAV and PCM conversions are
   checked here, in the image. → check: the voices shard, locally in the cloud image.
6. **Docs:** the voices guide says where requests leave from and that `localhost` works; CONTEXT's Phase (voice). The
   comment atop `phases/voice.ts`.

## Tests

- Unit: the provider requests and answers (no ffmpeg), `speak` and its reuse, container args.
- e2e: a compose with a cloud voice and with a local OpenAI-compatible server; no key in a container or file.

## Risks

- A resumed run whose environment no longer has the key: `new-run.ts` already refuses it before the voice phase.
- `test:systems` excludes `cloud-voice.test.ts` for its ffprobe; once it has none, it runs on every system.
