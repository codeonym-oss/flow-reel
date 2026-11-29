# 002: A wrong combination is refused by the types, and at the call before anything holds

**Date:** 2026-11-29 (decided alone; story decision 005 says "when the script loads")

**Decision:** **the script's types refuse `autoResolve: true` with `until`, with `timeout: "never"`, or with `input`
and no `default`; at run time the call throws before it holds or stops the capture, failing the step with the
reason.** A script is a function: its interrupts are only known when they are called. `flow-reel check` runs the
script, so it finds them without recording.
