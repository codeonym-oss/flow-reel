---
status: done
from: agent
found-while: the "Every feature" docs (#316)
resolved-by: "#320"
---

# The network wait never settles on an app that polls, so every step waits 10 s

**Seen:** recording the studio, every step waited the full 10 s before it ran, so the take was mostly waiting. The
studio refreshes each piece of data it shows every 2 s (`web/src/data.ts:6`, one timer per hook), so with several
hooks on a page a request starts more often than every 500 ms.

**Where:** `src/adapters/playwright/network.ts:5-6`. `idle()` waits for 500 ms with nothing loading, and gives up after
10 s. It ignores only server-sent event streams.

**Why later:** any app that polls (dashboards, chat, live status) hits this, but none of the tests or examples do.
The release didn't depend on it.

**What fixing it would take:** deciding what "the page is ready" means for an app that never goes quiet. Options:
ignore requests that repeat on a fixed period, let a script say which requests don't count, or wait only for the
requests the step itself started. It needs a decision before code, and a test app that polls.

## Decided

Ignore requests that repeat on a fixed period: no script word to learn, and a polling app needs nothing from its
script. A request is left out once it starts again after the same gap as the time before (within 10%, or 50 ms); one
that breaks its period is counted again.
