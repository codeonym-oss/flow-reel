# 001: "Needs you" is worked out from the lists the studio already serves

**Date:** 2026-11-28 (decided alone)

**Question:** story decision 005 has the server work out "Needs you". Does it need its own endpoint?

**Decision:** **no: the page works it out from `/api/reels`, `/api/runs` and `/api/workspaces`**, which the shell
already polls, with the same rules as Reels' "Needs you" (GH-154). Nothing is stored, as decision 005 asks. In order:

1. A script whose last run failed: Resume when it can go on, else See why.
2. A run that stopped (its process died) and can go on, the newest of its script: Resume.
3. A reel whose script changed since it was made: Recompose.
4. A project whose runs' files take 1 GB or more: Clean.

Three show; the rest fold. The side bar's Home shows how many there are.

- **Why:** one rule, in one place, for Reels and Home; a second endpoint would say the same thing twice.
- **Not chosen:** Clean whenever there is something to remove: every finished run leaves files, so it would never go.
