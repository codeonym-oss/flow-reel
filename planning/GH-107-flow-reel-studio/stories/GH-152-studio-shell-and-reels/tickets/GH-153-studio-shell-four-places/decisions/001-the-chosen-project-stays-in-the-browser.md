# 001: The chosen project stays in the browser

**Date:** 2026-11-28 (decided alone)

**Decision:** **the switcher's choice is kept in the browser's local storage**, by workspace id, and "All projects" when
none is kept or the kept one is gone. Every page reads it from one hook.

- **Why:** it is a viewer's preference, like the theme, and nothing on the server depends on it.
- **Not chosen:** a query in every URL: each link would have to carry it.
