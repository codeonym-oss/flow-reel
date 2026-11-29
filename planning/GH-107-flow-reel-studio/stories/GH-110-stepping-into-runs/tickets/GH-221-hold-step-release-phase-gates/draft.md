# Hold, step and release a run at its phase gates

**Problem:** the run engine has gates and a `held` state (epic decision 031), but nothing can hold a run.

**Change:** control version 2 with `hold`, `step`, `release`; the client that holds is the controlling client, and
the others only watch (story decision 002). `limits.held` and `limits.away` end a held run as `stopped` (003). The run
page gets Hold, and a bar with the gate, who holds it, since when, the time left, Step, Release and Cancel; "Needs you"
lists held runs (009). `watch` and `wait` say who holds a run and since when.

**For its pass:** how the run's process knows its controlling client is gone; Hold before the first phase.

**Done when:** a run held before its voice phase waits, steps to the next gate, and releases to the end; a second
studio tab can't step it; a held run whose studio closes becomes `stopped` after `limits.away`, frees its turn, and
`resume` goes on.
