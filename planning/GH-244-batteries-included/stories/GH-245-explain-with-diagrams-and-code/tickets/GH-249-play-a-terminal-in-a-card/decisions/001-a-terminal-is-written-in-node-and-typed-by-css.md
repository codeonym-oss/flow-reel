# 001: A terminal session is laid out in Node and typed by CSS

Decided alone, 2026-11-30.

**Decision:** like the chart card (GH-248 decision 001), the terminal card's body is written in Node: rows sized to fit
the window from the longest row and the number of rows, each command typed with a stepped clip and a caret, each
output shown when its command is done. The screen is always dark, whatever the card's theme, with the prompt in the
accent. At most 24 rows.

- **Why:** a terminal is text; its layout and timing follow from the props, so nothing needs to run in the page.
- **Not chosen:** a terminal emulator in the card runtime (megabytes to show text the script already holds).
