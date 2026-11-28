# 001: A run records how it was started

**Date:** 2026-11-28 (decided alone)

**Question:** "who started it" isn't in a run's folder.

**Decision:** **the run's request gains `from`: `terminal`, `studio` or `save`.** `flow-reel compose` says `terminal` (an agent
runs the same command; a resumed run keeps how it was started), the studio's Run says `studio`, and Run again on save says `save`. Runs
made before have none, and show none. The runs index is made again (its version goes up) so it carries `from`.

- **Why:** it is a fact of the run, known only when it starts; nothing can tell it afterwards.
- **Not chosen:** `agent`: an agent's terminal can't be told from a person's.
