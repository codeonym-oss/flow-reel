# 002: One list of reels for the chosen project, or for all

**Date:** 2026-11-28 (decided alone)

**Decision:** **`GET /api/reels`** answers the chosen workspace's scripts (`?workspace=`), or every workspace's whose
folder is still there, each script with its last reel, whether its script changed since, and the run that made it.
The Scripts screen's data is the same, one workspace at a time.
