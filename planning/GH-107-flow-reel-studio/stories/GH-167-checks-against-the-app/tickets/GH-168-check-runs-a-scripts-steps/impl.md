# Implementation: a check

## Read first

- `src/run/phases.ts`, `src/run/machine.ts`: phases and the state machine.
- `src/host/driver.ts`, `src/host/compose.ts`, `src/host/queue.ts`, `src/host/resume.ts`, `src/host/retention.ts`.
- `src/host/run-folder.ts` (`RunRequest`, `createRun`), `src/host/new-run.ts` (`startCompose`).
- `src/container/main.ts`, `src/container/protocol.ts`, `src/composer/phases/record.ts`.
- `src/cli/compose.ts`, `src/cli/progress.ts`, `src/cli/commands.ts`; `src/studio/api.ts`, `web/src/run.tsx`, `web/src/runs.tsx`.

## Steps

1. `CONTEXT.md`: **Check**, the **check** phase, and a run is one compose or one check. → check: read.
2. Phases: `Kind`, `phasesOf(kind)`; `check` is a result phase with no inputs; the machine takes `kind` from `created`
   and uses `phasesOf`; `done` for a check has no reel; step gates hold in `record` or `check`. → check: machine
   unit tests for a check run's phases, done without a reel, and a step gate in check.
3. Host: `RunRequest.kind`, `createRun` writes it, the driver appends `created` with it; `runPhase("check")` runs a
   container; `isHeavy` and `limitMs` take check; `whatNext` resumes a check from check; retention counts composes
   only. → check: run-folder, driver and retention tests.
4. Composer: `check` request and phase: replay with the timer on a wall clock, write `steps.json`. → check: build the
   image, `flow-reel check` the kit's quick script.
5. CLI: `flow-reel check <script> [--detach] [--json]`, the word "checking" in progress. → check: command test,
   usage line.
6. Studio: `RunView.kind`; Runs and a run's page say "check"; the run page shows only the check phase; Reels ignore
   checks for "last run failed" (GH-169 gives them their meaning). → check: web unit tests, the studio by hand.

## Tests

Machine and driver at their seams with fake work; the CLI command with a fake start; the composer by a real check
in the image (the e2e shards already build it).

## Risks

- Old journals: `created` without kind must read as a compose. Covered by the existing journal fixtures.
- The tracker's index version: `kind` joins the summary, so its version goes up and it is rebuilt.
