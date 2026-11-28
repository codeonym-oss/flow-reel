# 005: "Needs you" is worked out from state, and "What happened" from the runs

**Date:** 2026-11-28 (decided alone)

**Question:** what holds Home's "Needs you" list and its "What happened" feed?

**Decision:** **nothing new is stored for "Needs you":** the server works it out each time from the reels' states, the
runs that can go on, and what Clean would remove. An item goes away when its cause does. **"What happened"** lists the
runs' starts and ends, newest first, from the run trackers; what is new is what happened since the person last opened
Home, a time the studio keeps in its data folder (epic decision 007).

- **Why:** a stored list drifts from the truth; a derived one can't.
- **Not chosen:** an inbox with read and dismissed items: it was a third copy of "Needs you" (mockup review).
