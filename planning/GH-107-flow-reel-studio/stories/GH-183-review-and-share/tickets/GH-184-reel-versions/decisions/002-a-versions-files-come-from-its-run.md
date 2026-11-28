# 002: A version's files are served from its run, by the run's id

**Date:** 2026-11-29 (decided alone, ticket pass)

**Decision:** `GET /api/versions` lists a script's versions, `GET /api/versions/compare` compares two, and
`/api/reel` and `/api/reel-file` take `run=<id>` to read a version's reel from `<run>/reel` instead of the output
folder. The run must be a finished compose of that script in that workspace. Version numbers count the script's
done composes in the order they started, so a cleaned run keeps its number.

- **Why:** the same routes and players read any version; no second way to serve a reel.
