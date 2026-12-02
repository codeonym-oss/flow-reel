# 001: The run finds the voice server through the engine

**Date:** 2026-11-28 (decided alone)

**Question:** which port does the voice server use, and how does a run find it?

**Decision:** **the server is the container `flow-reel-voice`, labeled with its version, and its port is published on
`127.0.0.1` at a port the engine picks. A run asks the engine for that port (`docker port`), and waits until the server
answers `GET /health`, which it does once the model is loaded.** A server of another version is stopped and replaced.
Two runs starting it at once are fine: the second finds the first one's container.

- **Why:** no port to choose, configure or collide with; the engine already knows which container is running.
- **Not chosen:** a fixed port (it can be taken, and would become a setting); a state file naming the port (it goes
  stale when the server stops by itself).
