# 001: `date` takes an ISO date or date and time; without it the page's clock is left alone

**Date:** 2026-11-29 (decided alone)

**Decision:** **`date` is an ISO 8601 string, a date (`"2026-01-05"`, midnight UTC) or a date and time
(`"2026-01-05T09:00:00Z"`), checked when the script loads. With it, Playwright's clock starts the page there and
runs on; without it, nothing is installed and the page has the computer's own clock and timers.** The plugin's
references, which still say the clock is fixed, are corrected in #226, so that ticket's release commit stays
plugin-only.

- **Not chosen:** a `Date` object (a script's options stay JSON-like); installing the clock at the real time (it
  would still replace the page's timers for nothing).
