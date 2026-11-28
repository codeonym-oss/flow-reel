# GH-170: implementation

## Read

- `src/composer/steps.ts`, `src/composer/ports.ts`, `src/adapters/playwright/{integration,wrap}.ts`.
- `src/composer/phases/{record,check}.ts`, `src/host/results.ts`, `src/host/retention.ts`.
- `src/studio/server.ts`, `web/src/run.tsx` (`WentWrong`).

## Steps

1. `StepFailed` and `scriptLine` in the step timer. → check: unit tests.
2. `Session.showing()`; Playwright tracks the target. → check: typecheck.
3. `keepFailed` in record and check; `failed/` schema. → check: e2e, a check with a renamed button keeps the step,
   line 5, the target and the button on the page.
4. `makeResult` moves `failed/` to the run, clears it on the next start; retention cleans it.
   → check: unit test in run-folder.
5. `/api/failed`, `/api/failed-picture`, "What the app showed" on the run's page. → check: by hand in the studio.

## Risks

- A page that hangs: the screenshot has a 10 s limit, and a failure to keep it is only said.
