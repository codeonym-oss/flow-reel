# GH-172: implementation

## Steps

1. `checks` in `flow-reel.json`, validated. → check: workspace test.
2. `src/studio/schedule.ts`: `slotOf`, `appUrl`, `answers`, `checkWorkspace`, `scheduleChecks`; the studio starts it
   and stops it. Runs started from `schedule`. → check: unit tests with a fixed clock and a fake app.
3. `checked` on the workspace view; Home's "Last checks". → check: unit test of the words; by hand, a time a minute
   ahead with the app stopped.
4. Docs: settings reference and the runs guide.
