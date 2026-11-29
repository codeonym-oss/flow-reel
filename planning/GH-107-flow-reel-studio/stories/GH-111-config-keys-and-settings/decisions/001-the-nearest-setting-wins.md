# 001: The nearest setting wins, and a voice entry is replaced whole

**Date:** 2026-11-29 (decided alone, settles epic decision 006's open order)

**Decision:** **a flag wins over the workspace's `flow-reel.json`, which wins over the global configuration, which wins
over the built-in defaults.** The environment sets no setting. A `voice` entry is taken whole from the nearest level
that has one, never merged with another level's.

- **Why:** a merged voice entry could pair a workspace's `baseUrl` with the global entry's key, the leak decision 004
  exists to stop; whole entries are also what `config list` can explain in one line each.
