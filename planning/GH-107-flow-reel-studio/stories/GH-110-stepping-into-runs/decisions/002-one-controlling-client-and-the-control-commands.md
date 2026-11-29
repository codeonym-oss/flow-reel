# 002: One client controls a run; control version 2 adds hold, step, release, input and answer

**Date:** 2026-11-29 (decided alone)

**Decision:** **the run's control line goes to version 2, with `hold`, `step`, `release`, `input` and `answer` beside
`cancel` and `picture`.** The client that sends `hold` (or answers an interrupt) becomes the **controlling client**
until it releases or disconnects; the others watch, and their `step`, `release`, `input` and `answer` are refused,
naming who controls and since when. Only the studio sends these now (epic decision 014); `flow-reel watch` and `wait`
show who holds a held run and since when.

- **Why:** one controller is the rule of the draft; tying it to a connection makes "the controlling client
  disappears" a fact the run's process sees.
- **Not chosen:** CLI commands to hold and step: the terminal can't show the tab, and a TUI can add them later.
