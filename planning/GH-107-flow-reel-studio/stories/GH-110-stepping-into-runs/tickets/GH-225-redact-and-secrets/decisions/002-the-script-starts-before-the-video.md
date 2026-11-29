# 002: the script starts before the video, and its first action waits for it

**Date:** 2026-11-29 (decided alone)

**Decision:** **The recording starts the script as soon as the timing marker is gone; its first action waits for the
video's start. What the script does before its first action, such as `redact`, is done by the reel's first frame. A
sound or an effect logged before the first action is at the video's start.**

**Why:** the video opened half a second before the script ran, so an element redacted at the top of a script showed
in the reel's first frames.
