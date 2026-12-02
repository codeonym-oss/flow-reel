# GH-154 implementation

## Read first

- `src/studio/scripts.ts` (`counts`, `scripts`, `source`), `src/studio/api.ts` (`ScriptView`), `src/studio/server.ts`.
- `web/src/reel.tsx` (`Reels`, replaced), `web/src/app.tsx` (the side bar), `web/src/scripts.tsx` (`Row`).

## Steps

1. `ScriptView.reel` gains `changed` (its script's SHA-256 differs) and `run` (the run that made it, while its files
   remain). → check: `studio-scripts.test.ts` covers both.
2. `GET /api/reels[?workspace=]`: `ScriptsView[]`, skipping workspaces whose folder is gone. → check: a unit test.
3. `web/src/reels.ts`: `sortReels`, pure: Need you (last run failed, script changed), the others newest first, No
   reel yet. → check: `studio-reels.test.ts`.
4. `web/src/reels.tsx`: the page, cards, selecting several and recomposing them; "No reel yet" with Make the reel and
   copying a request for an agent. → check: in the studio.
5. The side bar: Reels replaces Reel; `/reel` without a run opens Reels. → check: by hand.

## Tests

- Unit: `changed` and `run`; `/api/reels` with a missing folder; the sorting.
- By hand: editing a script moves its reel to Need you; recomposing two starts two runs, the second waits.

## Risks

- Many videos on one page: `preload="metadata"`, so only their first bytes load.
