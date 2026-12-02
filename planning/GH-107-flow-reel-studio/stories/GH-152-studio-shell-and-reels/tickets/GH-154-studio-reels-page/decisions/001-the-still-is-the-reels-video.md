# 001: A card's still is the reel's own video

**Date:** 2026-11-28 (decided alone)

**Decision:** **the card shows the reel's video, paused near its start**, served by the run that made the reel
(`/api/reel-file`), so Watch opens that run's reel. When that run's files were cleaned, the card shows no still and
offers Recompose instead of Watch.

- **Why:** no new file route, and the still is what the reel looks like, not a step picture of the recording.

**Changed by GH-155 decision 001:** the still and Watch use the reel in the output folder, so every card has both.
