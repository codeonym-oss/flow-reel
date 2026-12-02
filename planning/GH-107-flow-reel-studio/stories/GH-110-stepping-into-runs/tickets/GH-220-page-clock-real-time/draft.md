# The page's clock is real time; a script can fix its date

**Problem:** every run starts the page's clock at 5 January 2026 (GH-1 decision 009), so logins, one-time codes and
payments that compare the page's time with a server's fail.

**Change:** the page's clock is real time. `date: "2026-01-05"` in a script's options starts it at that date, and it
runs on from there (story GH-110 decision 008). Cards keep their own clock.

**For its pass:** whether `date` takes a time too, and the docs and examples that rely on the fixed date.

**Done when:** a page reads today's date by default, and the given date with `date`; a reel of the example app still
composes and verifies.
