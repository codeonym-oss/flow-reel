# Implementation: hold, step and release a run at its phase gates

**Read first:** `src/run/machine.ts`, `src/run/control.ts`, `src/host/control.ts`, `src/host/owner.ts`,
`src/host/driver.ts`, `src/workspace/limits.ts`, `src/studio/server.ts` (`watchRun`), `src/studio/api.ts`,
`web/src/run.tsx`, `web/src/home.ts(x)`, `src/cli/progress.ts`.

1. Limits: `held` (15) and `away` (5) in `limits`, in both config levels and Settings. → check: `settings.test.ts`,
   `global-config.test.ts`.
2. The machine: `hold` takes `by`; `held` keeps `by` and `until`; `RunState.held` shows them. → check: `machine.test.ts`.
3. Control v2: `control`, then `hold`/`step`/`release`/`cancel` lines on it; one controlling connection. → check: a
   `control` test with two connections.
4. The run's process: the two timers, `stopped` "nobody came". → check: `driver.test.ts` / `owner.test.ts` with short
   limits.
5. The studio: the tab's control connection, `hold`/`step`/`release` messages, the run page's Hold and its bar,
   "Needs you" with held runs. → check: `studio-runs.test.ts`, the screen in a browser.
6. `watch` and `wait` print who holds a run and since when. → check: `progress.test.ts`.
7. Docs: runs, the studio, configuration, CONTEXT.md (controlling client). → check: `sphinx-build -W`.

**Risks:** a run held while queued keeps no turn, so its next phase may wait again after release; that is right.
