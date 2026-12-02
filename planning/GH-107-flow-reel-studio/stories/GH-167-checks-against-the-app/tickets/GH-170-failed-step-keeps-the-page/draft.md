# A failed step keeps what the page showed

## Problem

A step that fails in the app leaves a reason and nothing to see: a failed recording drops its capture, so the run's
page shows the step without a picture (epic follow-up of 2026-11-28).

## Change

- When a step fails, in a check or a recording, the integration keeps the page as it was: a picture, the step and the
  script's line, the target it waited for, and the elements of that role with their names and boxes (story decision
  003). It is a result of the failed phase.
- A failed run's page shows it under "What the app showed": the picture, with a box where the target was looked for.

Takes up `follow-ups/2026-11-28_1700_a-failed-recording-keeps-no-step-pictures.md`.

## Done when

- A check and a compose that fail at a renamed button both show the page's picture at that step.
- The kept result names the step's line in the script and the buttons on the page.
