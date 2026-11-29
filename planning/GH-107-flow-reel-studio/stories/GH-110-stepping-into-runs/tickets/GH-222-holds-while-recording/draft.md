# Holds while recording: step gates and capture parts

**Problem:** a hold before a step would be recorded, and the run's time with it.

**Change:** gates before each step while recording. A hold ends the capture's part; going on starts the next, with its
own marker; the render joins the parts (story decision 004, epic decision 018).

**For its pass:** where the record's events and step times are kept across parts; what a check (no capture) does at a
step gate.

**Done when:** a reel held three times while recording matches the same reel held never, frame for frame where the app
didn't change, and the marker flashes are cut.
