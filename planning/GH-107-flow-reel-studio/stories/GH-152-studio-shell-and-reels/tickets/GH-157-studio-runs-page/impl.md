# GH-157 implementation

## Read first

- `src/host/run-folder.ts` (`RunRequest`, `createRun`), `src/host/new-run.ts` (`startCompose`), `src/host/tracker.ts`.
- `src/studio/server.ts` (`startDetached`, on save), `src/studio/workspaces.ts` (`view`, `runs`).
- `web/src/workspaces.tsx` (`Today`, `EveryRun`: they move), `web/src/run.tsx` (`Choose`: it goes).

## Steps

1. `from` on the run's request, set by compose, resume, the studio and on save; on `Tracked` and `RunView`; the
   index's version goes up. → check: unit tests for each way of starting.
2. `RunView.bytes`: its heavy files' size. → check: a unit test.
3. `web/src/runs.tsx`: now (the running run with its phases and Cancel), waiting, the history with filters and how it
   was started, Trends folded. → check: in the studio.
4. Remove the moved parts from Workspaces and the Run screen's list; the side bar's Run becomes Runs. → check: no
   link to `/run` without an id is left.

## Tests

- Unit: `from` for compose, the studio's start and on save; an old run without it; `bytes`.
- By hand: a run from the terminal and one from the studio, both listed with how they started.
