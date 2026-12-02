# 002: The studio starts a check through the same endpoint as a compose

**Date:** 2026-11-28 (decided alone, ticket pass)

**Question:** how does the studio start a check?

**Decision:** `POST /api/runs` takes `kind: "check"` (any other kind is refused with 400), and starts a detached
check as `flow-reel check --detach` does. "Check all now" sends one per reel; the runs take turns (GH-119).

- **Why:** one way to start a run; a check differs only by its kind (GH-168 decision 001).
