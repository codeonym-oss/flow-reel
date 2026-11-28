# 001: A check is a run whose only phase is check

**Date:** 2026-11-28 (decided alone, under "Go ahead with next story, be autonomous")

**Question:** what runs when flow-reel checks a script against the app?

**Decision:** **a run, of one phase, `check`:** the composer replays the script's steps in the app through the
integration, in its container, with no capture, no voice and no video, and leaves a result saying which steps worked.
It is numbered, journaled, tracked, held at gates, cancelled and listed like any run, takes a turn at heavy work, and
publishes nothing. `flow-reel check <script>` and the studio start one.

- **Why:** one engine (epic decisions 014 and 031): the queue, the journal, cancel and the Runs page already work for
  it. Without a capture, a check takes about the script's own time, not a compose's.
- **Not chosen:** a compose that stops after record: it captures and cuts step pictures for nothing. A separate kind
  of job outside runs: a second queue and a second history for the same container.
- **Turns:** a check drives a browser in a container; running beside a recording would make the capture fall behind,
  so it waits its turn.
