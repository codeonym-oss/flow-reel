# 001: A reel's page shows the reel in the project's output folder

**Date:** 2026-11-28 (decided alone)

**Decision:** **a reel's page is `/reels/<workspace>/<script>`** and plays the reel in the project's output folder
(`reels/out/<script>.reel`), not a run's copy. The API names a reel the same way: `GET /api/reel?workspace=&name=` and
`GET /api/reel-file?workspace=&name=&path=`. Step pictures come from the run that made the reel, while its files remain.

- **Why:** that folder is the reel a person shares, and it stays when runs are cleaned, so every reel on Reels opens
  and plays.
- **Then:** the Reel screen at `/reel/<run>` goes; a run's "Open the reel" opens its script's reel page. Older reels
  kept by runs come back with versions, in the review and share story. A card's still uses the same file, so
  `ScriptView.reel.run` goes (GH-154 decision 001 changes: Watch is always there).
