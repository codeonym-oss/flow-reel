# GH-155 implementation

## Read first

- `src/host/score.ts` (`reelOf`, `reelFile`), `src/reel.ts` (`verifyReel`), `src/studio/scripts.ts`, `src/studio/server.ts`.
- `web/src/reel.tsx` (`Replay`, kept as the player), `web/src/scripts.tsx` (`Selected`, `Source`, `Open`: they move).

## Steps

1. `reelOf(dir, pictures?)` and `reelFile(dir, path)` take a reel folder. → check: `studio-live.test.ts` still passes.
2. API by workspace and name: `/api/reel`, `/api/reel-file`, `/api/reel/check`; the run-based reel routes go.
   → check: unit tests for each, a tampered file reported.
3. `ScriptView.reel.run` goes; the still and Watch use the reel's page and file. → check: Reels shows every still.
4. `web/src/reel.tsx`: the page with Watch, Script and Files tabs; the score folds under the player; Recompose.
   → check: in the studio, a reel whose run was cleaned plays.
5. The Scripts screen and the Reel screen go; Open a script by its path moves to Reels; links follow.
   → check: no link to `/scripts` or `/reel/` is left.

## Tests

- Unit: the reel API by name; check with a changed file; a missing reel answers 404.
- By hand: dark and light; a changed line on the Script tab; Run shows in the pill.

## Risks

- `/api/reel/check` hashes every file: asked once per tab opening.
