# 002: A diagram's Mermaid text is checked where the script calls card.diagram

**Date:** 2026-11-30 (the person chose it, after a side agent noted that a typo failed only at render)

**Question:** when does a syntax error in a diagram stop a compose?

**Decision:** **where the script calls `card.diagram`, in the record phase, like every other wrong card prop.** Mermaid's
parser is bundled for Node into `dist/checks/` by `npm run build` (vite.diagram-check.config.ts), with DOMPurify stubbed
out, since it needs a DOM and parsing doesn't use it. It loads the first time a script draws a diagram (about 0.4 s).
The card page still rejects `window.flowReelReady` on an error, for anything only drawing finds.

- **Why:** a typo found at render costs a whole recording and voicing; found where it is written, it costs seconds.
- **Not chosen:** at render only (late, as above); Mermaid as a runtime dependency (206 MB installed); checking in the
  app's browser during recording (it would touch the recording).
