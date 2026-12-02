# 002: The run's process steers the container on its input; held time doesn't count against the phase's limit

**Date:** 2026-11-29 (decided alone)

**Decision:** **the container's input takes `hold`, `step` and `release` lines besides `watch` and `unwatch`. Holding
is wanted after `hold`, until `release`. Before each step it is wanted, the container stops (ending the capture's part
while recording) and says `{ "type": "gate", "step": n }`; `step` or `release` lets it go on.** The run's process
records `held` with a step gate when it hears `gate`, and passes the person's `step` and `release` on.

- **A check** has no capture: at a step gate it only waits.
- **The phase's limit** (`limits.record`) stops counting while the run is held, and counts again when it goes on:
  `limits.held` and `limits.away` bound the hold.
- **A held run nobody comes for** is stopped, and its container with it.
- **A `gate` that arrives after the hold was let go** (`release` crossed it) is ignored: the container has the
  `release` too, and goes on.
