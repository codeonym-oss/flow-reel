# 002: The run's process times a held run

**Date:** 2026-11-29 (decided alone)

**Decision:** **when its run is held, the run's process starts `limits.held`; when the controlling connection closes
while the run is held or about to be, it starts `limits.away`. The first to run out appends
`{ type: "stopped", reason: "nobody came" }`; a `step` or `release` clears both.** The run's page and `watch` show the
time left from the `held` entry's time and the limits, which the `held` entry carries (`until`).

- **Why:** the run's process is the only one sure to be there while the run is; a studio may never come.
