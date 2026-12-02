# 001: Two versions' steps are matched by their comments, in order

**Date:** 2026-11-29 (decided alone, ticket pass)

**Question:** how are the steps of two versions matched, to say which were added, removed or reworded?

**Decision:** by the longest common sequence of their comments, from each version's `transcript.json`. A step whose
comment is in both is unchanged; a run of removed steps facing a run of added ones at the same place is paired, one
for one, as reworded; the rest are added or removed. A step is named by its number in the version it is in.

- **Why:** the transcript is in every version's reel and holds what a viewer hears; the script's lines move for
  reasons a viewer never sees (an import, a sound).
- **Not chosen:** by index: one inserted step would mark every later one as changed.
