# 001: Dotted keys, JSON-or-text values, and no brand in the global file

**Date:** 2026-11-29 (decided alone)

**Decision:**

- **Keys are dotted paths** (`voice.adapter`, `limits.render`); a value that parses as JSON is JSON, anything else is
  text, so `30` is a number and `nova` a word.
- **The global file takes `integration`, `voice`, `limits` and `keepRuns`, not `brand`:** a brand's files are relative
  to a workspace's scripts folder, which the global file has none of. This narrows story decision 002.
- **`limits` are taken phase by phase** from the nearest level; `integration` and `keepRuns` whole; `voice` whole
  (story decision 001).
- **`--save-config` stays** as it is, writing the workspace's file after a successful compose; `config set --local`
  writes it at once.
- A workspace's identity and folders aren't `config` keys: `init` owns them.
