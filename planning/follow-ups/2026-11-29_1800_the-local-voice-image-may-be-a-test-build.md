---
status: open
from: person
found-while: GH-110
resolved-by:
---

# The local `flow-reel-voice:0.7.0` image may be a test build, not the released one

While GH-110 was built, the e2e tests built the composer image from the checkout under the released name
`ghcr.io/codeonym-oss/flow-reel:0.7.0`. That image was backed up first and put back at the end. The voice server's
image, `ghcr.io/codeonym-oss/flow-reel-voice:0.7.0` (id 446fba565aaa on 2026-11-29), wasn't backed up, and it wasn't
checked whether the tests rebuilt it.

Left for later because it only matters on this computer, and only for a compose with the local voice.

To settle it: compare its id with the registry's (`docker buildx imagetools inspect ghcr.io/codeonym-oss/flow-reel-voice:0.7.0`),
or pull it again with `docker pull ghcr.io/codeonym-oss/flow-reel-voice:0.7.0`. Then set this to done.
