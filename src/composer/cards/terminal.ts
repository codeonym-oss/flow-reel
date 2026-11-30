// The terminal card (GH-249): a terminal session the script writes, each command typed after the prompt, then its
// output, laid out and timed in Node and played with CSS (like the chart card, GH-248 decision 001).
import { esc } from "./page.ts";

export const TERMINAL_REVEALS = ["type", "none"] as const;
const KEYS = ["lines", "prompt", "label", "reveal", "kicker", "title"];
/** The most rows a terminal card shows, outputs' lines included: past it, the text gets too small to read. */
export const MAX_ROWS = 24;

export type TerminalLine = { command: string } | { output: string };
export interface TerminalProps {
  lines: TerminalLine[];
  prompt: string;
  reveal: typeof TERMINAL_REVEALS[number];
  label?: string;
  kicker?: string;
  title?: string;
}

/** Checks `card.terminal`'s props where the script calls it. */
export function checkTerminal(value: unknown, extra: readonly string[]): TerminalProps {
  const word = "card.terminal()";
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${word} takes an object, as in card.terminal({ lines: [{ command: "npm install flow-reel" }, { output: "added 12 packages" }] })`);
  }
  const v = value as Record<string, unknown>;
  const known = [...KEYS, ...extra];
  const unknown = Object.keys(v).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown prop ${JSON.stringify(unknown)}; it takes ${known.join(", ")}`);
  if (!Array.isArray(v.lines) || !v.lines.length) {
    throw new Error(`${word}: lines must be a list of { command } and { output }, got ${JSON.stringify(v.lines)}`);
  }
  const lines = v.lines.map((line: unknown, i: number): TerminalLine => {
    const where = `${word}: lines[${i}]`;
    const keys = typeof line === "object" && line !== null && !Array.isArray(line) ? Object.keys(line) : [];
    if (keys.length !== 1 || !["command", "output"].includes(keys[0])) {
      throw new Error(`${where} must be { command: "…" } or { output: "…" }, got ${JSON.stringify(line)}`);
    }
    const text = (line as Record<string, unknown>)[keys[0]];
    if (typeof text !== "string" || (keys[0] === "command" && (!text.trim() || text.includes("\n")))) {
      throw new Error(`${where}: ${keys[0] === "command" ? "a command is one line of text" : "an output is text"}, got ${JSON.stringify(text)}`);
    }
    return keys[0] === "command" ? { command: text } : { output: text.replace(/\r\n?/g, "\n").replace(/\n+$/, "") };
  });
  const rows = lines.reduce((n, line) => n + ("output" in line ? line.output.split("\n").length : 1), 0);
  if (rows > MAX_ROWS) throw new Error(`${word}: ${rows} rows is too many to read on a card; show at most ${MAX_ROWS}`);
  for (const key of ["prompt", "label", "kicker", "title"]) {
    if (v[key] !== undefined && (typeof v[key] !== "string" || !(v[key] as string).trim())) {
      throw new Error(`${word}: ${key} must be non-empty text, got ${JSON.stringify(v[key])}`);
    }
  }
  if (v.reveal !== undefined && !TERMINAL_REVEALS.includes(v.reveal as TerminalProps["reveal"])) {
    throw new Error(`${word}: reveal must be "type" or "none", got ${JSON.stringify(v.reveal)}`);
  }
  return {
    lines, prompt: (v.prompt as string | undefined) ?? "$", reveal: (v.reveal as TerminalProps["reveal"] | undefined) ?? "type",
    ...(v.label ? { label: v.label as string } : {}), ...(v.kicker ? { kicker: v.kicker as string } : {}), ...(v.title ? { title: v.title as string } : {}),
  };
}

/** How long, in typed characters, the pause before a command and the moment an output takes. */
const PAUSE = 6;
const OUTPUT = 4;

/** The terminal card's page body: rows sized to fit the window, typed and shown on the card's clock. */
export function terminalBody(raw: Record<string, unknown>, c: { durationMs: number; enterMs: number }): string {
  const p = raw as unknown as TerminalProps;
  const typing = p.reveal !== "none";
  const start = typing ? c.enterMs + 150 : 0;
  const end = typing ? Math.max(start + 400, c.durationMs * 0.6) : 0;
  const chars = (s: string) => [...s].length;
  const weights = p.lines.map((line) => "command" in line ? PAUSE + chars(line.command) : OUTPUT);
  const perChar = (end - start) / weights.reduce((a, b) => a + b, 0);
  // The size that fits: a card is 96rem by 54rem; the window keeps about 78rem across, and the height left under the
  // title, at 1.5 lines a row.
  const rows = p.lines.flatMap((line) => "command" in line ? [`${p.prompt} ${line.command}`] : line.output.split("\n"));
  const widest = Math.max(...rows.map(chars), 20);
  const height = 54 - 8.4 - (p.title ? 9 : 0) - (p.kicker ? 2.6 : 0) - 3 - 4;
  const size = Math.min(2.4, 78 / (widest * 0.6), height / (rows.length + 1) / 1.5).toFixed(3);
  let at = start;
  const html = p.lines.map((line, i) => {
    if ("output" in line) {
      const t = at;
      at += weights[i] * perChar;
      return line.output.split("\n").map((text) => `<div class="row out" style="--t:${Math.round(t)}ms">${esc(text) || " "}</div>`).join("");
    }
    const t = at + PAUSE * perChar;
    const n = chars(line.command);
    const d = n * perChar;
    at += weights[i] * perChar;
    return `<div class="row" style="--s:${Math.round(at - weights[i] * perChar)}ms;--t:${Math.round(t)}ms;--d:${Math.round(d)}ms;--n:${n}">` +
      `<span class="prompt">${esc(p.prompt)}</span> <span class="cmd">${esc(line.command)}</span><i class="caret"></i></div>`;
  }).join("");
  const words = p.kicker || p.title ? `<div class="fr-stack" style="gap:1rem">${p.kicker ? `<span class="fr-kicker fr-enter">${esc(p.kicker)}</span>` : ""}
${p.title ? `<h1 class="fr-title fr-title-m fr-enter fr-d1">${esc(p.title)}</h1>` : ""}</div>` : "";
  const play = typing ? `.row{animation:fr-fade 1ms linear var(--s,var(--t)) both}
.cmd{display:inline-block;animation:fr-type var(--d) steps(var(--n),end) var(--t) both}
@keyframes fr-type{from{clip-path:inset(0 100% 0 0)}to{clip-path:inset(0 0 0 0)}}
.caret{animation:fr-caret var(--d) steps(var(--n),end) var(--t) both,fr-gone 1ms linear calc(var(--t) + var(--d) + 1ms) forwards}
@keyframes fr-gone{to{opacity:0}}
@keyframes fr-caret{from{opacity:1;transform:translateX(calc(var(--n) * -1ch))}to{opacity:1;transform:none}}
.row:last-child .caret{animation:fr-caret var(--d) steps(var(--n),end) var(--t) both,fr-blink 1s steps(1,end) calc(var(--t) + var(--d)) infinite}
@keyframes fr-blink{50%{opacity:0}}` : "";
  return `<style>
.term{flex:1;min-height:0;display:flex;flex-direction:column;border-radius:1.2rem;overflow:hidden;background:#0b0d12;
  box-shadow:0 0 0 1px var(--fr-line),0 3rem 7rem rgba(0,0,0,.32)}
.term .bar{flex:none;height:3rem;display:flex;align-items:center;gap:.6rem;padding:0 1.2rem;border-bottom:1px solid #222733}
.term .bar i{width:.85rem;height:.85rem;border-radius:50%;background:#2a303c}
.term .label{margin-left:1rem;color:#8a93a6;font-size:1.05rem}
.screen{flex:1;min-height:0;padding:2rem 2.6rem;font-family:var(--fr-font-mono);font-size:${size}rem;line-height:1.5;color:#e6e9ef;white-space:pre}
.row{position:relative;min-height:1.5em}
.out{color:#a3abbb}
.prompt{color:var(--fr-accent);font-weight:600}
.caret{display:inline-block;width:.6em;height:1.15em;vertical-align:-.2em;background:#e6e9ef;opacity:0}
${typing ? "" : ".row:last-child .caret{opacity:1}"}
${play}
</style><div class="fr-card" style="padding:${words ? "4.4rem" : "4rem"} 7rem 4rem;justify-content:flex-start;gap:2.6rem">${words}
<div class="term fr-lift"><div class="bar"><i></i><i></i><i></i>${p.label ? `<span class="label fr-mono">${esc(p.label)}</span>` : ""}</div>
<div class="screen">${html}</div></div></div>`;
}
