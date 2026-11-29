# 002: Every voice is called by the run, and the composer image has no voice

**Date:** 2026-11-28 (decided alone)

**Question:** how does `qwen3-tts-0.6b` reach the voice phase now that its model leaves the composer image?

**Decision:** **as a cloud voice does (GH-196): the run asks the voice server for each comment, one at a time, saves the
answers in `spoken/`, and the composer container converts them. `src/adapters/qwen` goes; the container has one way to
voice.** The local voice is named in the transcript as before (`qwen3-tts-0.6b`, its speaker, seed 0, its language), so
clips of reels composed with 0.7 are reused. A generation error answers HTTP 422, which isn't retried.

- **Equal to 0.7:** the same text, speaker, language and seed give the same samples as 0.7's image on the same machine.
  The clip's WAV header is ffmpeg's, as for cloud voices. Checked once against the 0.7.0 image (impl.md); the e2e
  test checks that the server gives the same clips in fresh containers.
- **Why one at a time:** the server generates on the CPU, one clip at a time; asking more at once only queues them
  behind long timeouts.
