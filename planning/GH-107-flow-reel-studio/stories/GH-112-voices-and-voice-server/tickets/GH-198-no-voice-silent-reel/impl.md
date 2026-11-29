# Implementation: no voice, a silent reel with captions

**Read first:** `src/settings.ts`, `src/host/compose.ts`, `src/composer/timeline.ts`, `src/composer/schema/voiced.ts`,
`src/composer/reel.ts`, `src/host/reel.ts`, `src/host/new-run.ts`.

1. `resolveSettings` returns no voice when none is named; a voice setting on its own is refused. → check:
   `test/unit/settings.test.ts`.
2. The voice phase without a voice writes an empty `voice.json`; `validateVoiced` takes one with no voice and no clips;
   the reel names a voice only when there is one, and has `audio/` only with clips. → check: `plan.test.ts`.
3. `readingMs` holds a silent comment (decision 001). → check: `timeline.test.ts`.
4. The queue, the studio and `withSettings` take no voice; the run screen shows "none". → check: the unit tests.
5. The compose says the reel is silent. → check: `test/e2e/silent.test.ts`, in the `cards` shard.
6. The e2e tests and the consumer check that speak with the local voice name it. → check: `record`, `plugin`,
   `cloud-voice` locally.
7. Docs: voices ("No voice"), quickstart, installation, configuration, troubleshooting, the CI recipe, README,
   CONTEXT.md, and the migration guide's voice and image steps. → check: `sphinx-build -W`.

**Risks:** a workspace that relied on the default voice composes silent reels after updating; the migration guide
and the compose's message say how to name it. The plugin's preflight and references still say the local voice is the
default: they change in the plugin-only pull request after this one.
