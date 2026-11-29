---
status: done
from: agent
found-while: GH-225
resolved-by: fix/241-loudness-with-high-peaks (GH-241)
---

# A mix whose peaks stand high above its voice misses its loudness target

**Seen:** #240's arm64 e2e, twice: the consumer demo's delivered voice measured -17.01 LUFS, against -16 ±1
(`src/composer/media/render.ts`, the check after the delivery encode).

**Cause:** the mix was normalized with loudnorm in linear mode, which stays linear only when the true peak is at most
14 dB above the loudness (-2 dBTP minus -16 LUFS). Sparse narration with a click sound goes past that. loudnorm then
switches to its dynamic mode, which misses the target on short audio: the render test's `dynamic` fixture landed at
-20.36 LUFS, and GH-5's build notes accepted rejecting such a reel.

**Decided (the person chose "fix mastering first"):** a linear gain to -16 LUFS always; where it would lift peaks over
the ceiling, a limiter run at 192 kHz holds them at -2.5 dBFS. Limiting moves the loudness a little, so the gain is
corrected and applied again until the result is within 0.1 LU, at most four passes. Realistic mixes land at -16.00
±0.05 within two passes. An impulse train (0.1 ms spikes, 53 dB crest) still overshoots the peak ceiling and is
rejected by the delivery check.
