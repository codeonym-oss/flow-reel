# GH-158 implementation

## Read first

- `web/src/run.tsx` (`Watch`, `Stage`, `Steps`, `Log`), `src/host/score.ts` (`stepPicture`).

## Steps

1. `WentWrong` in `run.tsx`: the sentence, the step and its picture when kept, whether it can go on, the reason in
   full, the phases, the steps; log and journal folded. → check: a failed run of the kit in the studio.
2. Drop the Failures tab. → check: running and done runs look as before.

## Tests

- By hand: a failure during recording (connection refused) and one with a step (the capture fell behind).
