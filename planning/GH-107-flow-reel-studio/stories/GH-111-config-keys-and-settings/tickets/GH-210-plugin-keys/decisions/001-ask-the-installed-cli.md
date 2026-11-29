# 001: preflight asks the installed flow-reel, and never reads a value

**Date:** 2026-11-29 (decided alone)

**Decision:**

- preflight runs the workspace's own `node_modules/flow-reel/dist/cli.js key list --json`, which lists names,
  scopes, workspaces and servers only. It never opens the keychain or `credentials.json` itself, so the plugin holds
  no copy of the store's format.
- The voice's key is `voice.key`, or the provider's usual key, global. A local key counts only when it belongs to
  this workspace's id. The server is the origin of `voice.baseUrl`, or the provider's.
- **Missing** is a fail, naming the `key set` command for the person to run in their own terminal. **Saved for
  another server** is a fail that tells the agent to ask the person; trusting a server is never the agent's call.
- With no flow-reel installed, the key can't be checked: a note, not a fail, since the runtime check already fails.
- An exported variable doesn't count, as in flow-reel itself.
- The test change touches `test/unit/plugin-helpers.test.ts`, at the root, as #204 did: the plugin's tests live
  there, and the runtime releases in the same 0.8 anyway.
