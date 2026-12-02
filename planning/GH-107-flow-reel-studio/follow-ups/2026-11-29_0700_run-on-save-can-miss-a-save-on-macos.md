---
status: done
from: agent
found-while: GH-187
resolved-by: fix/on-save-misses-a-save (the once-a-second check compares hashes)
---

# Run again on save can miss a save made right after it is switched on, on macOS

`src/studio/on-save.ts` watches the script's folder with `fs.watch`. On macOS that watcher starts listening
asynchronously, so a save made within moments of switching Run again on save on can go unseen, and no run starts.

Seen in CI: `test/unit/studio.test.ts` "lists a workspace's scripts, shows one, runs it, and switches Run again on save"
failed on macOS twice (PR #191 and #192, 2026-11-28), waiting 5 s for the `save` run; both passed on rerun. The test
saves right after switching it on. A person's first save usually comes seconds later, so it rarely shows in use.

Left for later: it predates story GH-183 and none of its changes touch the watcher.

Fix: the 1 s timer that `OnSave` already runs also compares each watched script's hash with the one it last saw, so a
missed event is caught within a second; the watcher stays for quick starts. Then the test passes on macOS without
reruns.
