# 003: Keys go to the system keychain through @napi-rs/keyring, or to a protected file

**Date:** 2026-11-29 (decided alone, settles epic decision 008's open points)

**Decision:** **`flow-reel key set` saves a key in the system keychain (Secret Service, macOS Keychain, Windows
Credential Manager) through `@napi-rs/keyring`; where none answers, in `credentials.json` in the data folder, which
only the person can read.** Saving to the file is announced each time.

- **Typed hidden** on a terminal, or read from standard input with `--stdin`; a key is never an argument.
- **The file:** created with mode 600 on Linux and macOS, and refused, with the `chmod` that fixes it, when others can
  read it. On Windows it is created readable only by the person (`icacls`), and refused when another account can read it.
- **CI** has no keychain: a job saves the key from its secret with `--stdin`, into the file.
- **Why this library:** maintained, prebuilt for every platform flow-reel runs on, with no build step.
- **Rejected:** calling each system's command-line tool (Windows has none that reads a credential back); keytar
  (archived).
