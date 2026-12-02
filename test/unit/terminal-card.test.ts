import { describe, expect, it } from "vitest";
import { themeFor } from "../../src/composer/cards/brand.ts";
import { builtInBody } from "../../src/composer/cards/catalog.ts";
import { cardRequest } from "../../src/composer/cards/words.ts";

const terminal = (value: unknown) => cardRequest("terminal", [value], { root: "/tmp", dir: "/tmp" }, {});
const lines = [{ command: "npm install flow-reel" }, { output: "added 12 packages in 2s\n" }];

describe("the terminal card (GH-249)", () => {
  it("takes a session, types it after a $ by default", () => {
    expect(terminal({ lines, title: "Install" }).props).toEqual({ lines: [lines[0], { output: "added 12 packages in 2s" }], prompt: "$", reveal: "type", title: "Install" });
    expect(terminal({ lines, prompt: "❯", label: "zsh", reveal: "none" }).props).toMatchObject({ prompt: "❯", label: "zsh", reveal: "none" });
  });

  it("fails where the script calls it, naming the word", () => {
    expect(() => terminal({ lines: [] })).toThrow(/card.terminal\(\): lines must be a list of \{ command \} and \{ output \}/);
    expect(() => terminal({ lines: [{ text: "ls" }] })).toThrow(/lines\[0\] must be \{ command: "…" \} or \{ output: "…" \}/);
    expect(() => terminal({ lines: [{ command: "ls", output: "a" }] })).toThrow(/lines\[0\] must be/);
    expect(() => terminal({ lines: ["ls"] })).toThrow(/lines\[0\] must be/);
    expect(() => terminal({ lines: [{ command: " " }] })).toThrow(/a command is one line of text/);
    expect(() => terminal({ lines: [{ command: "a\nb" }] })).toThrow(/a command is one line of text/);
    expect(() => terminal({ lines: [{ output: 3 }] })).toThrow(/an output is text/);
    expect(() => terminal({ lines: [{ output: Array.from({ length: 25 }, (_, i) => i).join("\n") }] })).toThrow(/25 rows is too many to read on a card; show at most 24/);
    expect(() => terminal({ lines, reveal: "lines" })).toThrow(/reveal must be "type" or "none"/);
    expect(() => terminal({ lines, shell: "zsh" })).toThrow(/unknown prop "shell"/);
  });

  it("types each command in order, its output after it, escaped", () => {
    const body = builtInBody("terminal", { lines: [{ command: "echo <b>" }, { output: "<b>" }, { command: "ls" }], prompt: "$", reveal: "type" },
      { props: {}, durationMs: 5000, enterMs: 400, fonts: {}, theme: themeFor("ink") });
    expect(body).toContain('<span class="cmd">echo &lt;b&gt;</span>');
    const times = [...body.matchAll(/--t:(\d+)ms/g)].map((m) => Number(m[1]));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(times[0]).toBeGreaterThan(550);
    expect(times.at(-1)).toBeLessThan(3000);
  });
});
