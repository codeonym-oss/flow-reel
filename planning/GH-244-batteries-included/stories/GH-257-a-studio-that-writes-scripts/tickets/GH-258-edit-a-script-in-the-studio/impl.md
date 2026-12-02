# GH-258 implementation

1. `src/studio/api.ts`: `ScriptSource.sha256`, `SaveScript`, `SavedScript`. → check: typecheck.
2. `src/studio/scripts.ts` `saveScript`: refuses (409) unless the file still has `from`'s hash; writes a temporary
   file and renames it over the script; keeps CRLF line endings. `POST /api/script` in `server.ts`, with a 2 MB body
   limit for it alone. → check: `test/unit/studio.test.ts`, "saves the editor's text…".
3. `web/src/editor.ts`: CodeMirror with TypeScript highlighting in the studio's colours; changed lines as moving line
   decorations; Ctrl+S. → check: the web build.
4. `web/src/script.tsx` `Source`: the editor, Save and the unsaved mark; a poll with a new hash replaces the text
   when there are no unsaved edits, else shows the conflict with "Load the file" and "Copy mine"; a warning before
   leaving with unsaved edits. → check: browser run (save, refused save after a change by hand, load the file).
5. Docs: the CLI reference's studio section. → check: read.

Risks: Run on save sees the studio's rename as a save (it watches the folder), as for editors that save by renaming.
