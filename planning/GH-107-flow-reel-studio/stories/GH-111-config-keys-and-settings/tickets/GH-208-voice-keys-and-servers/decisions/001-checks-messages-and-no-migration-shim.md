# 001: Where the key is checked, what is said, and no shim for 0.7's apiKeyEnv

**Date:** 2026-11-29 (decided alone)

**Decision:**

- **Checked three times, read once.** `startCompose` checks the key is saved and its server matches before the run
  exists; `resume` checks again when the voice phase is still ahead (record or voice); the run's process reads the
  value at the voice phase, from the data folder its run is in. The value is never in the run's request.
- **No flag names a key.** `--api-key-env` goes; a key is named in `voice.key` only, so a compose's flags can't send a
  saved key anywhere the file doesn't say. A flagged `--base-url` still has to match the key's server.
- **`init` doesn't migrate `apiKeyEnv`.** A 0.7 file with it is refused as any unknown key is; the migration guide's
  first step says what to do. A conversion inside `init` would be scaffolding in the core.
- **`credentials` goes from the known adapters and the run's request**: it only listed environment variables.
- **Messages:** "voice openai needs the global key OPENAI_API_KEY: save it with `flow-reel key set OPENAI_API_KEY
  --global`"; "voice openai would send OPENAI_API_KEY to <origin>, but that key is saved for <origin> only: …".
- **The tests' keys** are saved with `flow-reel key set --stdin`, with D-Bus pointed nowhere, so they go in the test
  data folder's file and never in the keychain of whoever runs them.
