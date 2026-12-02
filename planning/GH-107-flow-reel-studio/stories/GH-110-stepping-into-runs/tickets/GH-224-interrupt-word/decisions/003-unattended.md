# 003: `--unattended` on compose and check

**Date:** 2026-11-29 (decided alone)

**Decision:** **`flow-reel compose --unattended` and `flow-reel check --unattended` (and `FLOW_REEL_UNATTENDED=1`
for CI) tell the container: an interrupt with `autoResolve: true` returns its `default` at once, with no hold; any
other fails the step, naming the interrupt's message.**
