# 001: One page of three cards; a key comes in once; the test speaks in the browser

**Date:** 2026-11-29 (decided alone)

**Decision:**

- **Layout:** `/settings`, the rail's last place. Three cards: Configuration (key, value, level; Edit, Unset, and a
  Set line with the level, this workspace or every workspace), Keys (name, scope, server, store; Remove, and a Save
  line), Voice (Try the voice). With no project chosen it shows the global configuration and global keys.
- **One logic with the CLI:** `src/workspace/configure.ts` holds what `flow-reel config` does, and `knownServer`
  moves to the key store; the CLI and the studio call the same functions.
- **A key typed in the browser:** a `type=password` field with autocomplete off, sent once as JSON to
  `POST /api/keys` on the studio's locked 127.0.0.1 server, which logs no body; the answer is the saved key's name,
  scope, server and store. The field is emptied after every attempt.
- **The test:** `POST /api/voice/try` speaks one fixed line with the workspace's resolved voice and its saved key,
  as a run would, one attempt, and answers WAV in base64 (PCM is given a header); the page plays it with the Web Audio
  API, so the page's security policy needs no media source. The local voice is tried only when its server is already
  ready: a test never pulls or starts a 4.4 GB image.
- **Tests:** the server's functions with a keychain kept in memory, so no test writes to the keychain of whoever runs
  it; the screen checked by hand in a browser against a throwaway data folder.
