# GH-169: implementation

## Read

- `src/studio/scripts.ts` (`scripts`, `madeBy`), `src/studio/server.ts` (`/api/runs`), `src/studio/api.ts`.
- `web/src/reels.ts`, `web/src/reels.tsx`, `web/src/script.tsx`, `web/src/home.ts`, `web/src/home.tsx`.

## Steps

1. The scripts view lists composes in `runs` and the last check in `check`; `madeBy` skips checks.
   → check: a unit test with a compose and a check of one script.
2. `POST /api/runs` takes `kind: "check"`. → check: the studio test starts one and refuses another kind.
3. `stateOf` and `checkedAt` in `web/src/reels.ts` (decision 001); `groupReels` uses them.
   → check: unit tests of each state, and of a check from before the reel.
4. Reels: the state on each card, "checked …", "Watch the check", "Check all now". A reel's page: its state,
   "Check it against the app now", when its steps last worked and how long a check takes.
5. Home: "App changed" in Needs you, with See why. → check: the web build is clean; look at it in the studio.

## Risks

- A card's line grows: keep it one line, the state first.
