# 002: A note is a time in a version and a text, kept in the data folder

**Date:** 2026-11-29 (decided alone)

**Question:** what is a review note, and where is it kept?

**Decision:** **a note is a moment of a reel's version (its time in ms), a text, and whether it is resolved.** Its step
and comment are found from that version's transcript when it is shown, never stored. Notes are kept per script in the
data folder, beside the workspace's runs, never in the project. Open notes stay on the reel's page across versions,
each saying the version it was written on, until someone resolves it.

- **Why:** notes are a person's review, like the runs they review (epic decision 007); the project holds only what
  composes a reel.
- **Not chosen:** notes in the script as comments: flow-reel never edits a script (GH-167 decision 004).
