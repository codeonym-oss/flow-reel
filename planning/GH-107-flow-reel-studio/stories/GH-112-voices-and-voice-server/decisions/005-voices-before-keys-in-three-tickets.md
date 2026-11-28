# 005: This story comes before GH-111, in three tickets

**Date:** 2026-11-29 (decided alone; the person left the order to the agent: "do'em all, in order you like!")

**Decision:** **voices ship before config and keys (GH-111), in three tickets:**

1. **Voices called by the run** (001): connectors run on the host, the container converts offline, and the runner holds
   no key. Keys are still read from the variable `apiKeyEnv` names until GH-111.
2. **The voice server** (002, 004): the local voice in its own image, `flow-reel voice`, one composer image, the release.
3. **No voice** (003): a silent compose with captions, and the migration guide.

- **Why:** once the run calls the voice, a key never goes into a container, so GH-111 only changes where the run reads
  it from. In the other order, GH-111 would build a way to pass stored keys into the container that this story then
  deletes.
