# 001: An interrupt holds the run where it is, with its message

**Date:** 2026-11-29 (decided alone)

**Decision:** **`interrupt` holds the run inside its step: the journal's `held` entry has the gate `before: "step"`
with the step it is in, and an `interrupt` with its message and the input it asks for. It needs no hold asked first.
The capture stops meanwhile, as a hold's does (GH-222), and the step goes on after it on the same clock.** `watch`
and `runs` show it as `held`, with the message; Home's "Needs you" lists it with the message.

- **Ends it:** an `answer` on the control line (Continue, with the typed value for an `input`), the `until` element
  appearing, or its `timeout` with `autoResolve`. Each is journaled as `release`, with no value. Step and Release are
  refused on an interrupt: it asks for an answer.
- **Who answers:** any client while nobody controls the run; the controlling one otherwise. A tab that uses the
  screen during an interrupt becomes the controlling client (story decision 002).
- **Timeout:** `limits.held` unless given; `"never"` waits with no end. A person using the screen stops the countdown:
  the run then waits `limits.held` from then, and an `autoResolve` no longer goes on by itself.
- **CONTEXT.md:** *Interrupt*.
