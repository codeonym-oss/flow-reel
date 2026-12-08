# 001: A diagram builds in reading order, not in the source's order

Decided alone, 2026-11-30. **Superseded** for flowcharts and sequence diagrams with beats by GH-324 decision 002
(`../../GH-324-cards-build-beat-by-beat/decisions/002-a-diagram-builds-in-source-order.md`), 2026-12-08.

**Decision:** the parts of the drawn diagram (nodes, edges, labels, actors, messages, notes…) appear in reading order:
along the diagram's longer side first, so a wide flowchart builds from the left and a sequence diagram from the top.
Edges draw as strokes; everything else fades in. Only opacity and strokes move, since Mermaid places parts with
transforms.

- **Why:** the drawn SVG doesn't say which source line made which part for every diagram type; reading order works for
  all of them and is the order a viewer's eye follows.
- **Not chosen:** the source's order (it needs a mapping per diagram type, and can jump around the picture).
