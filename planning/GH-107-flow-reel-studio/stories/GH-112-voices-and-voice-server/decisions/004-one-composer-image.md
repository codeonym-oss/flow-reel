# 004: One composer image and one voice image

**Date:** 2026-11-29 (decided alone)

**Decision:** **the composer image is `ghcr.io/codeonym-oss/flow-reel:<version>`, built from today's `cloud` stage; the
`-cloud` tag and the `full` stage go. The voice image is built from its own Dockerfile, and a release builds, checks and
publishes both.** The voice no longer picks the composer image.

- **Changes:** GH-101 decisions 001 to 005 are superseded.
- **Why:** one image for every compose, about the size of today's cloud image.
