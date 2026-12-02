# 001: A version is a compose that made the reel; two are compared from their runs

**Date:** 2026-11-29 (decided alone)

**Question:** where do a reel's earlier versions come from, and what does comparing two show?

**Decision:** **a reel's versions are its script's composes that ended done, numbered in the order they started.** No
new copy is kept: each run already holds its reel and the script it composed (`reel/`, `scripts/`) for as long as
`keepRuns` keeps its heavy files. An older version stays listed, with "files removed", and can't be watched or compared.
Comparing a version with another shows the steps added, removed and reworded (from their transcripts and scripts), the
change in length and in the voice, and both reels side by side.

- **Why:** the runs are already the history (GH-108); a second store would keep the same files twice.
- **Not chosen:** copying each reel to a versions folder: twice the disk, and a second retention rule.
