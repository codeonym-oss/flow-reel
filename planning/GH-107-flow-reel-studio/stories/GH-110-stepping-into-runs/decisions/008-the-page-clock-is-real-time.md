# 008: The page's clock is real time; a script can fix its date

**Date:** 2026-11-29 (decided alone)

**Question:** real time or the fixed date (5 January 2026, GH-1 decision 009) by default?

**Decision:** **real time by default. `date: "2026-01-05"` in a script's options starts the page's clock at that date;
it runs on from there, as today.** Changes GH-1 decision 009. Cards keep their own frozen clock.

- **Why:** logins, one-time codes and payments compare the page's time with a server's; a reel that needs the same
  dates on every run says so in one option.
- **Not chosen:** a fixed date by default (every login reel would need an option to work).
