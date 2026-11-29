# 004: A voice names its key and scope; the run reads the key from the store

**Date:** 2026-11-29 (decided alone, settles epic decision 010's open points)

**Decision:** **the voice entry has `"key": { "name": "OPENAI_API_KEY", "scope": "global" }`, with `scope` `global` or
`local` and never left out; `apiKeyEnv` goes.** A plain environment variable never counts. The run's own process reads
the key from the store, so neither compose nor resume needs it in the environment.

- Inside the store a key is `global/<name>` or `<workspace id>/<name>`; nobody types or sees that.
- A known provider's voice with no `key` names its usual key, global, such as `OPENAI_API_KEY` for `openai`.
- A missing key fails before the run starts, with the `flow-reel key set` command that saves it.
