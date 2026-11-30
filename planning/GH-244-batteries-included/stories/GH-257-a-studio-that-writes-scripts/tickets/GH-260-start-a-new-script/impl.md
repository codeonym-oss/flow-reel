# GH-260 implementation

1. `src/studio/scripts.ts` `newScript` and `starter`; `POST /api/scripts` (`NewScript` in `api.ts`): a name of
   lowercase words with dashes, in folders if it likes; an http or https address; written with `wx`, so it never
   replaces a script (409). → check: `test/unit/studio.test.ts`, "makes a new script…".
2. `web/src/reels.tsx` `NewScript`: **New script** on the Reels screen opens a form (project when several are shown,
   name, the app's address, the path it will have), then opens the new script in the editor. → check: browser run.
3. Docs: the CLI reference's studio section. → check: read.

Checked: browser run: the script is made and opens in the editor with no problem underlined; a taken name is refused.
