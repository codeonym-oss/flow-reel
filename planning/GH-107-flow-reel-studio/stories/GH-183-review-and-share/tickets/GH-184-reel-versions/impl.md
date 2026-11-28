# GH-184: implementation

## Read first

`src/studio/scripts.ts` (madeBy, reelView, reelFileOf), `src/host/score.ts` (reelOf, reelFile), `src/host/tracker.ts`,
`web/src/script.tsx` (the tabs), `web/src/reel.tsx` (Replay, reelUrl).

## Steps

1. `CONTEXT.md`: **Version**. → check: the word is defined before code uses it.
2. `src/studio/versions.ts`: `versions(data, id, name)`, `compareSteps(before, now)`, `compare(data, id, name, a, b)`;
   types `VersionView`, `VersionChanges` in `api.ts`. → check: unit tests on a data folder with three composes, one
   cleaned; `compareSteps` added, removed, reworded.
3. Routes: `GET /api/versions`, `GET /api/versions/compare`; `run=` on `/api/reel` and `/api/reel-file`, refused for a
   run of another script or with no files. → check: studio tests.
4. Web: a Versions tab on a reel's page: the list, the comparison with the one before, Watch side by side. → check:
   by hand in the studio on an e2e workspace with several composes.
5. Docs: the studio guide's reel page.
