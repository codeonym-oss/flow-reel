// The code card (GH-246): highlighted code, from the script or a file in the scripts folder, revealed line by line or
// typed, with lines picked out. Its props are checked where the script calls `card.code`; the card runtime
// (card-runtime/code.ts) highlights it in the card page.
import { readFileSync } from "node:fs";
import { basename, extname } from "node:path";
import { type ScriptFiles, scriptFile } from "./brand.ts";
import { type CardFile, fileHash } from "./catalog.ts";
import { LANGUAGES } from "./languages.ts";
import { esc } from "./page.ts";

/** The most lines a code card shows: past it, the text gets too small to read. */
export const MAX_LINES = 40;
export const REVEALS = ["lines", "type", "none"] as const;
const PLAIN = ["text", "txt", "plain", "plaintext"];
const KEYS = ["code", "file", "lines", "language", "label", "highlight", "reveal", "kicker", "title"];

/** A code card's props once checked: the text shown, its first line's number and the lines picked out. */
export interface CodeProps {
  code: string;
  language: string;
  start: number;
  highlight: number[];
  reveal: typeof REVEALS[number];
  label?: string;
  kicker?: string;
  title?: string;
}

/** `"4-6,9"`, `[4, 5, 6]` or `4` as sorted line numbers; `word` names the prop in errors. */
export function lineNumbers(value: unknown, word: string): number[] {
  const bad = () => new Error(`${word} must be a line number, a list of them, or text such as "4-6,9", got ${JSON.stringify(value)}`);
  const lines = new Set<number>();
  const add = (n: number) => { if (!Number.isInteger(n) || n < 1) throw bad(); lines.add(n); };
  if (typeof value === "number") add(value);
  else if (Array.isArray(value) && value.length) value.forEach((n) => add(n as number));
  else if (typeof value === "string" && value.trim()) {
    for (const part of value.split(",")) {
      const m = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
      if (!m) throw bad();
      const [from, to] = [Number(m[1]), Number(m[2] ?? m[1])];
      if (to < from) throw bad();
      for (let n = from; n <= to; n++) add(n);
    }
  } else throw bad();
  return [...lines].sort((a, b) => a - b);
}

const text = (value: Record<string, unknown>, key: string) => {
  const v = value[key];
  if (v !== undefined && (typeof v !== "string" || !v.trim())) throw new Error(`card.code(): ${key} must be non-empty text, got ${JSON.stringify(v)}`);
  return v as string | undefined;
};

/** Checks `card.code`'s props, reading a file it names, and returns them with the file's hash. */
export function checkCode(value: unknown, scripts: ScriptFiles, extra: readonly string[]): { props: CodeProps; files: CardFile[] } {
  const word = "card.code()";
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${word} takes an object, as in card.code({ file: "snippets/save.ts" }) or card.code({ code: "…", language: "ts" })`);
  }
  const v = value as Record<string, unknown>;
  const known = [...KEYS, ...extra];
  const unknown = Object.keys(v).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown prop ${JSON.stringify(unknown)}; it takes ${known.join(", ")}`);
  if ((v.code === undefined) === (v.file === undefined)) throw new Error(`${word} takes either code, the text itself, or file, a file in the scripts folder`);
  const files: CardFile[] = [];
  let source: string;
  let fromFile: string | undefined;
  if (v.file !== undefined) {
    const { file, inside } = scriptFile(scripts, v.file, `${word}: file`);
    source = readFileSync(file, "utf8");
    files.push({ path: inside, sha256: fileHash(file) });
    fromFile = inside;
  } else {
    if (typeof v.code !== "string" || !v.code.trim()) throw new Error(`${word}: code must be non-empty text, got ${JSON.stringify(v.code)}`);
    source = v.code;
  }
  let lines = source.replace(/\r\n?/g, "\n").replace(/\n+$/, "").split("\n");
  let start = 1;
  if (v.lines !== undefined) {
    const picked = lineNumbers(v.lines, `${word}: lines`);
    const [first, last] = [picked[0], picked.at(-1)!];
    if (picked.length !== last - first + 1) throw new Error(`${word}: lines must be one range, such as "10-30", got ${JSON.stringify(v.lines)}`);
    if (last > lines.length) throw new Error(`${word}: lines ${first}-${last} go past the code's ${lines.length} lines`);
    lines = lines.slice(first - 1, last);
    start = first;
  }
  // Common leading spaces are taken off, so a part from deep inside a file starts at the left.
  const indent = Math.min(...lines.filter((l) => l.trim()).map((l) => /^[ \t]*/.exec(l)![0].length));
  if (Number.isFinite(indent) && indent > 0) lines = lines.map((l) => l.slice(indent));
  if (!lines.some((l) => l.trim())) throw new Error(`${word}: the code is empty`);
  if (lines.length > MAX_LINES) {
    throw new Error(`${word}: ${lines.length} lines is too many to read on a card; show at most ${MAX_LINES}, with lines: "10-40"`);
  }
  const fromEnding = fromFile ? extname(fromFile).slice(1).toLowerCase() : "";
  const language = (text(v, "language") ?? (LANGUAGES.includes(fromEnding) ? fromEnding : "text")).toLowerCase();
  if (!LANGUAGES.includes(language) && !PLAIN.includes(language)) {
    throw new Error(`${word}: unknown language ${JSON.stringify(v.language)}; it takes Shiki's names, such as "ts", "python", "rust", "shell" or "text"`);
  }
  const last = start + lines.length - 1;
  const highlight = v.highlight === undefined ? [] : lineNumbers(v.highlight, `${word}: highlight`);
  const outside = highlight.find((n) => n < start || n > last);
  if (outside !== undefined) throw new Error(`${word}: highlight ${outside} is not among the lines shown, ${start} to ${last}`);
  if (v.reveal !== undefined && !REVEALS.includes(v.reveal as CodeProps["reveal"])) {
    throw new Error(`${word}: reveal must be ${REVEALS.map((r) => JSON.stringify(r)).join(", ")}, got ${JSON.stringify(v.reveal)}`);
  }
  const label = text(v, "label") ?? (fromFile ? basename(fromFile) : undefined);
  const props: CodeProps = {
    code: lines.join("\n"), language: PLAIN.includes(language) ? "text" : language, start, highlight,
    reveal: (v.reveal as CodeProps["reveal"] | undefined) ?? "lines",
    ...(label ? { label } : {}), ...(text(v, "kicker") ? { kicker: text(v, "kicker") } : {}), ...(text(v, "title") ? { title: text(v, "title") } : {}),
  };
  return { props, files };
}

// The syntax colours, per theme: a dark set for ink, ocean and ember, a light one for paper. Keywords take the accent.
const DARK = { text: "var(--fr-fg)", comment: "color-mix(in srgb,var(--fr-muted) 75%,transparent)", keyword: "var(--fr-accent)",
  string: "#a5d6a7", number: "#f8c890", function: "#9fd1ff", constant: "#f4a3c0", parameter: "var(--fr-fg)",
  punctuation: "var(--fr-muted)", link: "var(--fr-accent)", "string-expression": "#a5d6a7" };
const LIGHT = { ...DARK, string: "#2e7d32", "string-expression": "#2e7d32", number: "#b35c00", function: "#1859a8", constant: "#ad1457" };

/** The code card's page body; the card runtime fills `#fr-code` and says when it is ready. */
export function codeBody(p: Record<string, unknown>, light: boolean): string {
  const colours = Object.entries(light ? LIGHT : DARK).map(([k, c]) => `--fr-code-token-${k}:${c};`).join("") + "--fr-code-foreground:var(--fr-fg);";
  const words = p.kicker || p.title ? `<div class="fr-stack" style="gap:1rem">${p.kicker ? `<span class="fr-kicker fr-enter">${esc(p.kicker)}</span>` : ""}
${p.title ? `<h1 class="fr-title fr-title-m fr-enter fr-d1">${esc(p.title)}</h1>` : ""}</div>` : "";
  return `<style>:root{${colours}}
.window{flex:1;min-height:0;display:flex;flex-direction:column;border-radius:1.2rem;overflow:hidden;background:var(--fr-surface);
  box-shadow:0 0 0 1px var(--fr-line),0 3rem 7rem rgba(0,0,0,.32)}
.window .bar{flex:none;height:3rem;display:flex;align-items:center;gap:.6rem;padding:0 1.2rem;border-bottom:1px solid var(--fr-line)}
.window .bar i{width:.85rem;height:.85rem;border-radius:50%;background:var(--fr-line)}
.window .label{margin-left:1rem;color:var(--fr-muted);font-size:1.05rem}
.window .lang{margin-left:auto;color:var(--fr-muted);font-size:.95rem;text-transform:uppercase;letter-spacing:.12em}
.stage{flex:1;min-height:0;position:relative;overflow:hidden}
#fr-code{position:absolute;left:0;top:0;margin:0;padding:2rem 2.6rem 2rem 1rem;font-family:var(--fr-font-mono);
  font-size:var(--fr-code-size,1.7rem);line-height:1.55;color:var(--fr-fg);white-space:pre;tab-size:2;transform-origin:0 0}
.ln{display:flex;position:relative;padding-right:2rem}
.ln .num{flex:none;width:3.6em;padding-right:1.4em;text-align:right;color:var(--fr-muted);opacity:.55;user-select:none}
.ln .txt{display:inline-block;position:relative}
.ln.hi::before{content:"";position:absolute;inset:0 -2.6rem 0 -1rem;background:color-mix(in srgb,var(--fr-accent) 13%,transparent);
  border-left:.3rem solid var(--fr-accent);opacity:0;animation:fr-fade .5s ease-out var(--fr-focus) both}
.ln.dim>span{animation:fr-code-dim .5s ease-out var(--fr-focus) both}
@keyframes fr-code-dim{to{opacity:.38}}
.caret{position:absolute;top:.15em;bottom:.15em;width:.6em;background:var(--fr-accent);opacity:0}
</style><div class="fr-card" style="padding:${words ? "4.4rem" : "4rem"} 7rem 4rem;justify-content:flex-start;gap:2.6rem">${words}
<div class="window fr-lift"><div class="bar"><i></i><i></i><i></i>${p.label ? `<span class="label fr-mono">${esc(p.label)}</span>` : ""}
${p.language !== "text" ? `<span class="lang fr-mono">${esc(p.language)}</span>` : ""}</div><div class="stage"><pre id="fr-code"></pre></div></div></div>
<script type="module" src="/fr/runtime/code.js"></script>`;
}
