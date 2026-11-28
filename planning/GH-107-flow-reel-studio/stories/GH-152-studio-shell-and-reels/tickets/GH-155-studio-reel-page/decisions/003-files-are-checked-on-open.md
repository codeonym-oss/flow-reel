# 003: The Files tab checks the files when it opens

**Date:** 2026-11-28 (decided alone)

**Decision:** **the Files tab asks `GET /api/reel/check`**, which runs `verifyReel` (as `flow-reel verify` does), and
marks each file that is missing, changed or not in the manifest. It is asked when the tab opens, not every 2 seconds:
hashing a video takes time.
