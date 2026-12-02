# Implementation: the key store

**Read first:** `src/host/data.ts`, `src/cli/command.ts`, `src/settings.ts` (the known voices' key names and URLs).

1. `src/host/keys.ts`: `saveKey`, `readKey`, `removeKey`, `listKeys`, `serverOf`, `checkProtected`, a `Keychain` seam
   over `@napi-rs/keyring`. → check: `keys.test.ts` with an in-memory keychain and a missing one.
2. `src/cli/key.ts`: `flow-reel key set|remove|list`, hidden input or `--stdin`, scope from the workspace, server from
   the known provider or `--server`. → check: the CLI test in `keys.test.ts`; no output holds the value.
3. Docs: the CLI reference, CONTEXT.md ("Saved key"). → check: `sphinx-build -W`.

**Risks:** the native module must load on every platform CI runs (prebuilt binaries for all of them); a macOS or
Windows runner uses its real keychain in the CLI test, under a temporary service name, removed at the end.
