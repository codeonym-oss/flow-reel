# Notes on a reel, handed to the agent

**Problem:** a reviewer who wants a moment changed has nowhere to say so but a chat, with a timestamp typed by hand.

**Change** (story decisions 002, 003): on a reel's page, a Notes tab and "Add a note here" at the player's time. Notes
are marks on the timeline, listed with their time, step and comment, and resolved when done. Open ones stay across
versions with the version they were written on. "Hand the notes to your agent" copies one request; `flow-reel notes
<script>` prints it (`--json`). Kept in the data folder. "Note" goes in `CONTEXT.md`.

**For the ticket pass:** the file's shape and how two studio tabs writing at once are kept apart; the request's
words; whether Home counts open notes.

**Done when:** a note added at 0:07 shows on the timeline with step 2 and its comment, survives a recompose marked
"on version N", disappears from the open list once resolved, and `flow-reel notes` prints it.
