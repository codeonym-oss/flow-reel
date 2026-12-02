# 001: A run's kind is in its request and its first journal entry

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** how does the engine know a run is a check?

**Decision:** `request.json` gets `kind: "check"`, and the journal's `created` entry carries it too; the state
machine reads a run's phases from it: `record, voice, plan, render, publish` for a compose, `check` for a check. A
run that says no kind is a compose, so every run made so far stays valid.

- **Why:** the machine is pure and knows only the journal (epic decision 031); the request is what the studio and
  the CLI read.
- **Not chosen:** passing the phases to the machine from outside: two truths for what a run is.
