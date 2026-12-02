# 003: CI and the release carry the composer image and the voice image

**Date:** 2026-11-28 (decided alone)

**Decision:** **an e2e shard names the images it uses, `composer`, `voice` or both. The release builds, tests and
publishes both, each in its own repository: `ghcr.io/codeonym-oss/flow-reel` and `ghcr.io/codeonym-oss/flow-reel-voice`,
with the same candidate checks as before.** The `voice` shard holds the server's own test and the composes that use the
local voice.

- **Owner's step at the first release:** GHCR creates `flow-reel-voice` private; it must be made public once, as
  `flow-reel` was.
