# 001: The record phase joins its parts into one capture, and the cue sheet lists the gaps

**Date:** 2026-11-29 (decided alone)

**Decision:** **a hold while recording stops the capture's part; going on starts the next part, with its own marker
flash. At the end the record phase joins the parts into one `capture.mp4` with a stream copy (no re-encoding), and the
cue sheet's `capture.gaps` lists, on the recording's clock, each later part's start up to its cut. The plan drops the
gaps' frames as it drops a skip's, with no card.** The steps and events stay on one timeline, so the voice, the plan,
the step pictures and the score read the cue sheet as before.

- **Why:** story decision 004 had the render join the parts. Joining them in the record phase keeps one capture for
  everything that reads it, costs no quality (a stream copy of parts encoded alike), and keeps the render as it is.
  Story decision 004's open question (one timeline or a part index) is answered: one timeline.
- **A recording with no hold** is one part, with no gaps: the same files as before.
