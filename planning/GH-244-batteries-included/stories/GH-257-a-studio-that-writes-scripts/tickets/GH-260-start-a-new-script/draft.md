# Start a new script from the studio

## Problem

A workspace's first script, or a new one, is made by copying a file by hand or asking an agent.

## Fix

"New script" on a workspace's reels: a name and the app's URL make `<name>.reel.ts` in the scripts folder, from a
starter that opens the page and says one comment, then open it in the editor. A name already taken is refused.

## Done when

- A new script is written with the starter and opens in the editor; a taken or invalid name is refused (unit and
  browser check).
