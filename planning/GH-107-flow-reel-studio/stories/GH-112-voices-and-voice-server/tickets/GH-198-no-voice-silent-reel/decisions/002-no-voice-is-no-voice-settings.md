# 002: No voice is settings without a voice, and a voice result with no clips

**Date:** 2026-11-29 (decided alone)

**Decision:** **`Settings.voice` is optional, and the voice phase without one writes `voice.json` with no voice and no
clips, in the run's process, with no container.** The reel's transcript and manifest then name no voice, and the reel
has no `audio/` folder. Plan, render, captions and the reel cache need no change.

- A voice setting given without a voice (`--speaker`, `voice.language` and the like) is refused, naming the setting:
  it would otherwise be dropped without a word.
- The compose says the reel is silent once its engine is found, naming `voice.adapter` and the guide.
- The studio shows "none" where it names a run's voice.
- **Rejected:** a "none" voice adapter. It would be a voice that isn't one, special-cased in every place that reads
  a voice.
