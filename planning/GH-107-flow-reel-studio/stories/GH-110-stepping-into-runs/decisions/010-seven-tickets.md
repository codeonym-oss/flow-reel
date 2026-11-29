# 010: Seven tickets, the clock first

**Date:** 2026-11-29 (decided alone)

**Decision:** in this order, each one shipped and checked alone:

1. **The page's clock** (008).
2. **Hold, step and release at phase gates** (002, 003, 009): control v2, the controlling client, the limits.
3. **Holds while recording** (004): step gates, capture parts, the join.
4. **The remote screen** (001, 007).
5. **`interrupt`** (005).
6. **`redact`, and secrets kept out of files** (006, 007).
7. **The plugin teaches `interrupt` and `redact`**: its own ticket, so its release commit is plugin-only.

- **Why:** each step needs the one before (no step gates before holds, no interrupt without the remote screen),
  except the clock, which is small and alone.
