# 006: Five tickets, the check first

**Date:** 2026-11-28 (decided alone)

**Question:** how does the story split?

**Decision:** in this order, each shipping alone:

1. A check: the `check` phase, `flow-reel check`, and the terms in `CONTEXT.md`.
2. A reel's state from its checks, and checking from the studio.
3. A failed step keeps what the page showed.
4. A fix to try.
5. Checks on a schedule.

- **Why:** every later ticket reads checks; 3 is useful for composes too, and 4 needs 3. The schedule only repeats
  what 1 and 2 do.
