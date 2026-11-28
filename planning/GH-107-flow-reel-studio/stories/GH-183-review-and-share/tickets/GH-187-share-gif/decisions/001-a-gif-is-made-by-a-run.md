# 001: A GIF is made by a run of its own kind

**Date:** 2026-11-29 (decided alone, ticket pass)

**Question:** is making a GIF a run (a kind with one phase, its history and its turn) or a container job?

**Decision:** **a run of kind `gif`, with one phase, `gif`**, as a check is a run with one phase (GH-167 decision 001).

- **Why:** heavy work takes turns through runs (the queue is keyed on a run's folder and its owner); a job outside
  runs would need a run's folder faked, or a second queue. As a run it is watched, cancelled, listed and logged like
  every other, with no new path.
- The phase reads the reel in the output folder (mounted read-only as `/reel`), writes the GIF to its result folder,
  and the run ends by writing `<script>.gif` beside the reel. It never records, voices or renders.
- A `gif` run is never a version of the reel, and the Versions tab and a reel's state ignore it.
- **Not chosen:** a container job run straight from the studio: it would skip the turn at heavy work, or fake one.

# Width, frame rate and size

The GIF is 800 px wide at 10 frames a second, with a palette made from the video; when that is over 10 MB (what a
GitHub comment takes), it is made again at 640 then 480 px. Over 10 MB at 480 px, the run fails saying the reel is too
long for a GIF, and to share the MP4.
