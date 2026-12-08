import { describe, expect, it } from "vitest";
import { beatOfLine, beatSpans, emptyBeat, flowchartLines, sequenceLines } from "../../src/composer/cards/beats.ts";

describe("beats (GH-324)", () => {
  it("build each beat from its start to 60% of the way to the next, after the card's way in", () => {
    expect(beatSpans(undefined, 5000, 400)).toEqual([{ start: 550, end: 3000 }]);
    expect(beatSpans([0, 2100, 5300], 6500, 400)).toEqual([{ start: 550, end: 1260 }, { start: 2100, end: 4020 }, { start: 5300, end: 6020 }]);
    // A short beat still builds for 0.4 s.
    expect(beatSpans([0, 600], 3000, 400)[0]).toEqual({ start: 550, end: 950 });
  });

  it("put a line in the first beat that reaches it, and the rest in the last", () => {
    expect([2, 3, 4, 9].map((line) => beatOfLine(line, [3, 5, undefined]))).toEqual([0, 0, 1, 2]);
  });

  it("follow a sequence diagram's lines as Mermaid lists its messages", () => {
    // The same diagram Mermaid 12 lists as autonumber, message, activation, message, deactivation, activation, alt,
    // message, else, message, end, deactivation, note, rect, message, end.
    const { entries, participants } = sequenceLines(`sequenceDiagram
  autonumber
  box Aqua Group
  participant B as Browser
  participant W
  end
  B->>+W: open
  W-->>-B: redirect
  activate B
  alt ok
    B->>W: yes
  else no
    B-xW: no
  end
  deactivate B
  Note right of W: n
  rect rgb(0,0,0)
  W->>K: k: with a colon
  end`);
    expect(entries).toEqual([2, 7, 7, 8, 8, 9, 10, 11, 12, 13, 10, 15, 16, 17, 18, 17]);
    expect([...participants]).toEqual([["B", 4], ["W", 5], ["K", 18]]);
  });

  it("follow a flowchart's lines: nodes where first named, edges in order, subgraphs at their line", () => {
    const source = `flowchart LR
  AG["Agents (harness)"] -->|"MCP: CH"| CH["chat service"]
  %% a comment
  CH --> DB[("conversations_db")]
  WEB["Artifacts page"] -->|"list, open"| CH
  subgraph X [Group]
    P --> Q & R
  end
  style P fill:#fff`;
    const lines = flowchartLines(source, [{ start: "AG", end: "CH" }, { start: "CH", end: "DB" }, { start: "WEB", end: "CH" },
      { start: "P", end: "Q" }, { start: "P", end: "R" }]);
    expect(lines.edges).toEqual([2, 4, 5, 7, 7]);
    expect(["AG", "CH", "DB", "WEB", "P", "R"].map(lines.node)).toEqual([2, 2, 4, 5, 7, 7]);
    expect(lines.subgraph("X")).toBe(6);
  });

  it("find a beat whose lines draw nothing", () => {
    expect(emptyBeat([2, 4, 6], [3, 5, undefined])).toBe(-1);
    expect(emptyBeat([2, 6], [3, 5, undefined])).toBe(1);
  });
});
