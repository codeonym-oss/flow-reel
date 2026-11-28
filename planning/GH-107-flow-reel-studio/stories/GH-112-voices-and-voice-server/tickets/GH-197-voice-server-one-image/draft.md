# The voice server, and one composer image

**Problem:** the local voice makes a second composer image of several GB, and its model loads again at every compose.

**Change** (story decisions 002 and 004): `ghcr.io/codeonym-oss/flow-reel-voice:<version>` runs Qwen3-TTS and answers
`POST /v1/audio/speech` on `127.0.0.1`, with `language` and `seed` beyond OpenAI's fields. The voice `qwen3-tts-0.6b`
is this server: a run starts it when it isn't running, and it stops after 30 minutes without a request.
`flow-reel voice start|stop|status`. The composer image is one, `flow-reel:<version>`, without the `-cloud` tag; CI
and the release build and check both images.

**For the ticket pass:** the port and how a run finds the server; how the release checks the voice image; the e2e
shards.

**Done when:** a reel composes with `qwen3-tts-0.6b` through the voice server, with clips equal to 0.7's for the same
text and settings; a second compose reuses the loaded model; the composer image is about the size of 0.7's cloud image.
