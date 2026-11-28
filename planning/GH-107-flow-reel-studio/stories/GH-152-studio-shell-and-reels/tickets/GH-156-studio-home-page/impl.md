# GH-156 implementation

## Read first

- `web/src/reels.ts` (`groupReels`), `web/src/workspaces.tsx` (Clean), `web/src/app.tsx`, `src/studio/server.ts`.

## Steps

1. `src/studio/seen.ts` and `POST /api/seen`. → check: a unit test.
2. `web/src/home.ts`: `needs()` (decision 001), `happened()` (starts and ends, newest first, new since seen),
   `trends()` (states, runs per day, median time to a reel, 14 days). → check: unit tests.
3. `web/src/home.tsx`: Needs you, Made lately (Reels' cards), What happened, How the reels are doing (folded).
   → check: in the studio.
4. `/` opens Home; the side bar is Home, Reels, Runs; Workspaces goes. → check: no link to `/workspaces` is left.

## Tests

- Unit: the order of needs; a failed run fixed by a later done run goes; Clean from 1 GB; what is new since seen.
