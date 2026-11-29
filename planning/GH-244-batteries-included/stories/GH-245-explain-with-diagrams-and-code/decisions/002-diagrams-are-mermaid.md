# 002: Diagrams are written in Mermaid

**Date:** 2026-11-29 (decided alone; the person said "like mermaid diagrams")

**Question:** which language does a diagram card take?

**Decision:** **Mermaid's, every diagram type it draws (flowcharts, sequence, class, state, entity-relationship,
timelines, and the rest).** The source comes from the script or from a `.mmd` file in the scripts folder.

- **Why:** people and agents already write Mermaid; GitHub and most docs render it; one language covers most diagrams.
- **Not chosen:** a flow-reel diagram language (one more thing to learn); D2 or Graphviz (less known, and they need a
  native binary in the image).
