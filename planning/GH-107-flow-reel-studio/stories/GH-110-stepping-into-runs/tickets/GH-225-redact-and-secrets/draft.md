# `redact`, and typed secrets kept out of files

**Problem:** a reel can show an email, a balance or a key the app displays; text a script types into a password field
is written in the event log.

**Change:** `locator.redact({ style: "block" | "blur" })` covers the elements in the page, in their frames, for the
rest of the run (story decision 006). Typing into password or redacted fields keeps its place and length, not its
text; an `input: "secret"` value is typed only into such fields (007).

**For its pass:** how the cover follows elements cheaply; captions of redacted typing.

**Done when:** a redacted element is covered in the reel, the live picture and the stills through scrolling and
updates, inside a frame too; a search of a run's files finds none of the typed secrets.
