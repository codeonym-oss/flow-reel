# 002: A diagram builds in its source's order (supersedes GH-247 decision 001)

Decided alone, 2026-12-08.

**Decision:** flowcharts and sequence diagrams build in the order their source states things; each beat shows what
the lines up to its `through` create. The card runtime maps parts to source lines for these two types:

- sequence: participants declared or first used on a line; messages and notes by their order in the source, which is
  the order Mermaid draws them; a block (`loop`, `alt`, `opt`, `rect`) from its opening line. An actor's box, label and
  life line are one part.
- flowchart: a node from the first line that names it; edges by their order in the source (Mermaid's edge order); a
  subgraph from its `subgraph` line.

Other diagram types keep the reading order of GH-247 decision 001, and refuse `beats` where the script calls the card,
naming the two types that take them.

- **Why:** a voice explains in the source's order; screen order jumps between columns and split a box from its label.
- **Not chosen:** rendering the diagram once per beat from a prefix of its source (blocks left open don't parse).
