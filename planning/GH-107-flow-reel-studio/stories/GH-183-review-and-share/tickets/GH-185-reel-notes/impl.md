# GH-185: implementation

## Read first

`src/studio/versions.ts` (made, versions), `src/studio/scripts.ts` (workspaceOf, scriptOf), `src/host/data.ts`
(workspaceDir), `src/cli/logs.ts` (a small command), `web/src/script.tsx` (the tabs).

## Steps

1. `CONTEXT.md`: **Note**. → check: defined before code uses it.
2. `src/studio/notes.ts`: the file (`workspaces/<id>/notes/<script>.json`), `notesOf`, `addNote`, `resolveNote`,
   `handOver` (the request's text). → check: unit tests: add, step found, resolve and reopen, across versions, the text.
3. Routes: `GET /api/notes`, `POST /api/notes`, `POST /api/notes/resolve`. → check: studio test.
4. `flow-reel notes <script> [--json]`. → check: unit test of the command's output.
5. Web: the Notes tab: the reel, the notes on its timeline, "Add a note at m:ss", resolve, "Hand the notes to your
   agent". → check: by hand in the studio.
6. Docs: the reels guide, the CLI reference.
