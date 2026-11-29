# 001: The remote screen is the live picture, with input sent to the virtual display

**Date:** 2026-11-29 (decided alone)

**Question:** how do the person's mouse and keyboard reach the run's tab (epic decision 020)?

**Decision:** **the studio shows the live picture it already has (GH-138), and sends pointer, wheel, key and clipboard
events over the run's control connection to its process, which passes them on the container's input lines; the
container plays them on the virtual display with `xdotool`, and the clipboard with `xclip`.** Input goes to the X
display, not the page, so popups, `<select>` menus and file choosers drawn outside the page get it too.

- **Why:** no new port, no new client, nothing installed beyond two small packages in the composer image; the run's
  token already guards the connection (GH-108 decision 016).
- **Not chosen:** VNC with noVNC (a second server, port and picture); Playwright's input through the page (misses
  windows drawn outside the page).
- **To check early (ticket 4):** the delay end to end, and the picture's rate while held.
