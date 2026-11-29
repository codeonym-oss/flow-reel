# 001: The person's input reaches a run held before a step, from its controlling tab

**Date:** 2026-11-29 (decided alone)

**Decision:** **input is taken only while the run is held before a step while it records, and only from the
connection that controls it. Held before a phase, there is no browser to type into; a check has no live picture to
use.** While held, the live picture comes 12 times a second instead of 4, with the display's pointer. Control version 2 adds `input`, with one event; the run's process passes it on the container's
input as `input <event JSON>`, and the container plays it on the display with `xdotool`.

- **Why:** the script is stopped there, so the person and the script never act at once; a hold while recording ends
  the capture's part (GH-222), so what the person does isn't in the reel.
