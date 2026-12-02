# 002: The global configuration is a file in the data folder, written by `flow-reel config`

**Date:** 2026-11-29 (decided alone)

**Decision:** **the global configuration is `config.json` in flow-reel's data folder, and `flow-reel config get`,
`set`, `unset` and `list` write and read it with `--global`, or the workspace's `flow-reel.json` with `--local`.**
Inside a workspace `--local` is the default; outside one, `--global` must be given. `list` shows each value with its
level: flag, local, global or default.

- The global file takes the settings a workspace can set (integration, voice, brand, limits, keepRuns), and nothing
  that names a workspace.
- **Why the data folder:** flow-reel already keeps everything of its own there, and `FLOW_REEL_DATA_DIR` moves it, for
  tests and CI alike.
