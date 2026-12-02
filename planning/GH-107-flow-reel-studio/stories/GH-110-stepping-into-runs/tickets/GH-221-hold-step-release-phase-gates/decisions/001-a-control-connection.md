# 001: A client takes control on a connection it keeps open

**Date:** 2026-11-29 (decided alone)

**Decision:** **Control version 2 adds `hold`, `step` and `release`, one JSON line each, each answered, on a
connection a client may keep open. The connection that holds a run controls it until it releases it or closes; another
connection's `hold`, `step` or `release` is refused, naming who controls it and since when.** `hold` names its client
(`"the studio"`), which the journal keeps (`{ type: "hold", by }`) and `held` shows. There is no separate `control`
command: holding is taking control (changed while building: one command fewer, same rule).

- **In the studio:** a run's tab opens its control connection with its first Hold, and closes it with the tab's
  WebSocket. So "the controlling client is gone" is a closed connection, which the run's process sees at once.
- **`cancel` alone**, as `flow-reel cancel` sends it, stays a one-line command any reader of the run's folder may send.
