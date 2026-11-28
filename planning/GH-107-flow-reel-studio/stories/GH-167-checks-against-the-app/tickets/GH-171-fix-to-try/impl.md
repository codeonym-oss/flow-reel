# GH-171: implementation

## Read

- `src/host/results.ts` (`failedPage`), the reel's `events.json` (`src/composer/schema/events.ts`).
- `src/studio/{server,workspaces,live,api}.ts`, `web/src/run.tsx`, `web/src/reels.ts`.

## Steps

1. `src/host/fix.ts`: `fixFor`, `nameIn`, `markAppBug`, `isAppBug`. → check: unit tests (place, nearest name, none,
   a comment naming the old label, the verdict).
2. `GET /api/fix`, `POST /api/runs/app-bug`; `appBug` on run views. → check: typecheck.
3. The run page's "A fix to try": the line before and after, Copy the fix for your agent, Open the script, It's a bug
   in the app. → check: by hand, on a check whose button was renamed.
4. `stateOf` ignores a check called a bug in the app. → check: unit test.
