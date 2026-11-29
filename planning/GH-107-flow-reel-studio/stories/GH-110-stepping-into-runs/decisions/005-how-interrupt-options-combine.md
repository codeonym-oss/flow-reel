# 005: How `interrupt`'s options combine

**Date:** 2026-11-29 (decided alone; the proposal in epic decision 019, accepted)

**Decision:** `await interrupt(message, { until?, input?, default?, timeout?, autoResolve? })`.

- **What ends it:** Continue in the studio; or, with `until` (a locator), that element appearing; or, with `input`
  (`"text"` or `"secret"`), the value typed in the studio, which `interrupt` returns.
- **`timeout`:** milliseconds or `"never"`; `limits.held` by default. When it runs out, `autoResolve: true` goes on
  (with `default` for an `input`), and `autoResolve: false`, the default, makes the run `stopped`.
- **A person stepping in stops the countdown.**
- **Refused when the script loads:** `autoResolve: true` with `until`, with `timeout: "never"`, or with `input` and
  no `default`.
- **`--unattended`** (CI): an interrupt with `autoResolve: true` passes at once (with its `default`); any other fails
  the run at once, naming the interrupt.
