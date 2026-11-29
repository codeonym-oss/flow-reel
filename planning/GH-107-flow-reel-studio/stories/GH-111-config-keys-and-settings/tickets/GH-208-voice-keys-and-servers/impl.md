# Implementation: a voice's key and its server

**Read first:** `src/settings.ts`, `src/workspace/config.ts`, `src/host/new-run.ts`, `src/host/compose.ts`,
`src/host/voice-client.ts`, `src/host/keys.ts`.

1. `VoiceSettings.key: { name, scope }`; a known provider's usual key, global, by default; `apiKeyEnv`,
   `--api-key-env`, `credentials` and `credentialsFor` go. `voice.key` is validated. → check: `settings.test.ts`.
2. `voiceKey(data, voice, workspace)`: the saved value once its server matches the voice's endpoint. → check:
   `keys.test.ts`: two values of one name, global and local, each to its own server; a mismatch refused.
3. `startCompose` and `resumeRun` check it; the voice phase reads it; the voice client sends it. → check: the unit tests,
   and `cloud-voice.test.ts` (missing, mismatched, then composing).
4. The e2e projects and the consumer save their fake key with `key set --stdin`. → check: the e2e shards.
5. Docs: voices ("Keys"), configuration, settings, CLI, CI recipe, troubleshooting, migration, quickstart,
   installation, tutorials, README. → check: `sphinx-build -W`.

**Risks:** the plugin's preflight still checks the environment until GH-210.
