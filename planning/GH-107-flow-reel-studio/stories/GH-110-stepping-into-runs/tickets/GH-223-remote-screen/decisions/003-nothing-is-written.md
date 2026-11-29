# 003: Nothing the person types is written

**Date:** 2026-11-29 (decided alone)

**Decision:** **the input events go from the tab's WebSocket to the control connection, to the container's input, to
`xdotool`, and nowhere else: no journal entry, no log line, no error message holds them.** A refused or failed event
is answered with what went wrong, never with the event.

- **Checked by** an end-to-end test: a person's clicks, keys and paste reach the app in a held recording, and a search
  of the run's folder, its log and the reel finds none of what was typed.
