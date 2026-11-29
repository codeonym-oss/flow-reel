# Implementation: the page's clock is real time; a script can fix its date

**Read first:** `src/adapters/playwright/browser.ts`, `src/adapters/playwright/load.ts`,
`src/adapters/playwright/integration.ts`, `src/index.ts` (`ScriptOptions`), `test/unit/load.test.ts`,
`test/e2e/runs.test.ts` ("a check").

1. `ScriptOptions.date`; `loadScript` refuses one that isn't an ISO date or date and time. → check: `load.test.ts`.
2. `launchBrowser(viewport, date?)` installs the clock only with a date. → check: the e2e below.
3. e2e: two checks, one script reading today's year, one with `date: "2031-02-03"` reading 2031. → check: `runs.test.ts`.
4. Docs: the script options in the guide and the reference, the "Fixed so every compose is the same" section,
   the migration guide. → check: `sphinx-build -W`.

**Risks:** reels whose app shows dates change from one compose to the next; `compare` already ignores what the app
shows.
