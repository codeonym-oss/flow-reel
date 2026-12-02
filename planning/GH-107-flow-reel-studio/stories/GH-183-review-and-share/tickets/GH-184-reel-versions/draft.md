# A reel's versions, and what changed between two

**Problem:** a recompose replaces the reel. Nobody can see what the last change did, or watch the reel before it.

**Change** (story decision 001): a reel's page gets a Versions tab listing the script's composes that ended done,
numbered, newest first, each with its date, length and voice, or "files removed". Picking one compares it with the
one before: the steps added, removed and reworded, the change in length and voice, and "Watch side by side". The
studio serves a version's reel files from its run. "Version" goes in `CONTEXT.md`.

**For the ticket pass:** how steps are matched between two versions (by comment, by index, by the script's lines);
whether Watch plays an older version; what the API returns.

**Done when:** with three composes of a script, the page lists versions 1 to 3, version 3 compared with 2 names the
changed comment and the length difference, and both play side by side; a version whose files were cleaned is listed
and can't be opened.
