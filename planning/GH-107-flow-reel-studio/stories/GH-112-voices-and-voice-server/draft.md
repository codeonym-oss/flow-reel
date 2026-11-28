# Voices

## Goal

A person chooses any voice: a provider, their own endpoint, or flow-reel's local voice. The composer image is one and small,
and scripts never run beside an API key.

## What it delivers

- **Voices called by the run** (decision 001): the run's process asks the voice and the composer container converts what
  came back, offline, so `localhost` endpoints work and no container holds a key.
- **Connectors:** OpenAI, Gemini, OpenRouter, Together, Groq, ElevenLabs, and any OpenAI-compatible endpoint with its address
  and an optional key.
- **The voice server** (002): today's local voice in its own image, answering as an OpenAI-compatible endpoint, started by
  a run that needs it and by `flow-reel voice`. The model stays loaded between runs.
- **One composer image** (004), without the local voice.
- **No voice configured** (003): the compose is silent, with captions, and says how to add one.
- **The migration** from the built-in voice and from the two images of 0.7, documented.

## Rules every ticket keeps

- The same comment and voice settings reuse the saved clip, whichever voice spoke it.
- A missing or failing voice never loses a recording: the run resumes from the voice phase.
- The voice server's audio matches 0.7's local voice for the same text and settings.

## Done when

- A reel composes with the voice server, with a provider, with another local endpoint, and silently with none.
- The runner's container holds no key.
- The composer image is about the size of today's cloud image.

## Not part of this story

- Other machine learning (word timings, translation), and hosting the voice server for a team.

## Tickets, in the order they ship

1. #196 Voices called by the run.
2. #197 The voice server, and one composer image.
3. #198 No voice: a silent reel with captions.

Decisions 001 to 005. It ships before GH-111 (decision 005).
