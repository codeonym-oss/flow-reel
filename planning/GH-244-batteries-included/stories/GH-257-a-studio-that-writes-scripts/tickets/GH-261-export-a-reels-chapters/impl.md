# GH-261 implementation

1. `src/studio/exports.ts` `chaptersOf`: the chapter cards of `events.json` (already on the video's clock), `0:00`
   first with the intro's title or "Intro", times as `m:ss` or `h:mm:ss`; `exportsOf` adds them to `ExportsView`.
   → check: `test/unit/exports.test.ts`.
2. `web/src/script.tsx` Share tab: "Chapters for a video site" with the lines and **Copy**, and a hint when there
   are fewer than three. → check: browser run.
3. Docs: the reels guide's "Share a reel". → check: read.

Changed from the first draft (copied in `history/`): the transcript needs no card times, since `events.json` holds
them on the video's clock, and no file is written: the copied text is the export.
