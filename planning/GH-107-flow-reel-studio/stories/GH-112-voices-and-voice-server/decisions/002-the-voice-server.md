# 002: The voice server is today's local voice in its own image, started by a run that needs it

**Date:** 2026-11-29 (decided alone)

**Question:** what does the voice server accept, who starts it, and when does it stop?

**Decision:** **`ghcr.io/codeonym-oss/flow-reel-voice:<version>` runs Qwen3-TTS as today's image does, and answers
`POST /v1/audio/speech` like OpenAI's speech API on `127.0.0.1` only.** Beyond OpenAI's fields it takes `language` and
`seed`; `voice` is the speaker. The voice `qwen3-tts-0.6b` is this server: a run that needs it starts it when it isn't
running, and it stops after 30 minutes without a request. `flow-reel voice start`, `stop` and `status` do it by hand.

- **Why:** the model stays loaded between composes, and a person never has to start anything before their first reel.
  The name `qwen3-tts-0.6b` stays, so existing configs and their reused clips keep working.
- **Audio:** the same text, speaker, language and seed give the same clip as 0.7's image.
- **Not chosen:** a server that only starts by hand (a first compose that fails until a command is learned); one that
  runs until stopped (several GB of memory held for nothing).
