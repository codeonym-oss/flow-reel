# 001: The integration says what the app shows; the composer keeps it in `failed/`

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** where is the page caught, and where is it kept?

**Decision:**

- The `Session` port gets `showing()`: a picture of the page, the target the script's last locator action looked for,
  and, when it looked by role, the elements of that role with their names and boxes (at most 30). Playwright's
  integration tracks the target as its wrapped locators act.
- The step timer throws a `StepFailed` that carries the step and the line of the script whose action failed, read
  from the stack while the script's call is still on it.
- Record and check, when the script fails with its session open, write `failed/page.jpg` and `failed/failed.json` in
  their folder. `makeResult` moves `failed/` to the run's folder when the phase fails, and removes it when a phase
  starts again, so a run keeps only its last failure. Cleaning a run's files removes it too.
- The studio reads it at `GET /api/failed` and `/api/failed-picture`; a failed run's page shows "What the app
  showed": the picture with a box on each element of the role, what it looked for, and their names.

- **Why:** only the integration knows the page; the host keeps results as folders and a failed phase leaves none,
  so the one thing a failure keeps has its own folder beside the results.
- **Not chosen:** reading the target out of Playwright's error text: it changes between versions.
