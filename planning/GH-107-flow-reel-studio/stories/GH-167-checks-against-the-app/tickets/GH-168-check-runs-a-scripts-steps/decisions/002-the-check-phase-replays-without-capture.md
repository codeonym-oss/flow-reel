# 002: The check phase replays on the composer's display, without capture

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** what does the composer do in a check?

**Decision:** it opens the script on its display as record does, runs it with the same words, timer and gates, with
no marker, no capture and no step pictures, and leaves `check/steps.json`: each step's index, comment and times. It
uses the workspace's composer image (nothing new to pull), takes a turn like a recording, and is limited by
`limits.record`. The steps it reports live are the same `step` progress as record's, so the run's page shows them.

- **Why:** the same replay is the point: a check says the reel's steps still work, so it must run them the same way.
- **Retention:** keeping runs counts composes only; a check's files are small, and nightly checks must not push out
  the last good composes (GH-171 reads them).
