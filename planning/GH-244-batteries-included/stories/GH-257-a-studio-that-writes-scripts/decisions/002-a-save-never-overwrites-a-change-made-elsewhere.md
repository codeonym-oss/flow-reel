# 002: A save never overwrites a change made elsewhere

**Date:** 2026-11-30 (decided alone)

**Decision:** a save carries the hash of the text the editor started from. The server writes only while the file
still has that hash, atomically; otherwise it refuses, and the editor says the file changed since it was opened and
offers to load it (the person's unsaved text stays until they choose).

- **Why:** scripts are also edited by hand and by agents, often at the same time; a silent overwrite loses work.
- **Not chosen:** merging the two texts (wrong merges in code are worse than a refusal); locking the file (other
  editors don't know the lock).
