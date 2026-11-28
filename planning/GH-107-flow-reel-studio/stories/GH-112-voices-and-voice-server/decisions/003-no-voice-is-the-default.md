# 003: With no voice configured, a compose is silent, with captions

**Date:** 2026-11-29 (decided alone, from epic decision 022)

**Decision:** **a workspace without a voice in its config composes a silent reel with captions, and the compose says how
to add a voice.** `flow-reel init` asks nothing about voices; the guide shows how to set one, the local voice first.

- **Changes:** GH-1 decision 004 (a local voice by default) is superseded. A workspace that relied on it sets
  `voice.adapter` to `qwen3-tts-0.6b`; the migration guide says so.
- **Why:** every voice is now something the person chose, and the first compose needs neither a key nor a second image.
