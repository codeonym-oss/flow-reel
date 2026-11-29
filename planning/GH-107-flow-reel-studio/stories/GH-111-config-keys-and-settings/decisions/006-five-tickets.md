# 006: Five tickets, configuration first

**Date:** 2026-11-29 (decided alone)

1. **#206** Global and local configuration, and `flow-reel config` (001, 002).
2. **#207** The key store and `flow-reel key` (003).
3. **#208** A voice names its key and scope, tied to its server; docs, migration, CI (004, 005).
4. **#209** The studio's Settings screen: configuration, keys, voices, and a test of a voice.
5. **#210** The plugin knows keys and scopes (plugin-only).

Each ships alone: #207's store is used by nobody until #208, which then removes `apiKeyEnv`.
