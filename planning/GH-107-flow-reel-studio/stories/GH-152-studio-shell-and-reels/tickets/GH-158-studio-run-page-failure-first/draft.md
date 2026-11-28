# A run: the app while it runs, what went wrong once it failed

## Problem

The Run screen shows the same panels whatever the run's state; a failure is found in the journal and the log.

## Change

- While it runs: the app's picture and the step first, then the phases and the score.
- Once failed or stopped: what went wrong in one sentence, the step it stopped at with its picture, whether it can go
  on, and Run again or Resume; the steps with their times; the log and the journal folded.
- Once done: a link to its reel.

## Done when

- A failed run's page leads with its reason and the step's picture, and Resume appears only when it can go on.
- Every GH-109 Run screen feature is still there: cancel, resume, the live picture, the score, the log.
