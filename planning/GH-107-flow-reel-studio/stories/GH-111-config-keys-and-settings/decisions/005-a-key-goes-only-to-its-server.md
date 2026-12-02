# 005: A key is saved with its server, and goes to no other

**Date:** 2026-11-29 (decided alone, how epic decision 011 is built)

**Decision:** **a key is saved with the origin of the one server it may reach: a known provider's key name gives that
provider's endpoint; any other key needs `--server <url>`.** Before a voice is asked, the run compares its endpoint's
origin with the key's, and refuses, naming both, when they differ.

- `key list` shows each key's name, scope, server and where it is stored, never its value.
