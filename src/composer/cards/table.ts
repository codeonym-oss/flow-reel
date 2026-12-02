// The table card (GH-276): a header and up to ten rows, text or numbers, laid out and timed in Node and shown with CSS
// (like the chart card, GH-248 decision 001). Numbers align right in the mono font; one row can be marked.
import { esc } from "./page.ts";

export const TABLE_REVEALS = ["rows", "none"] as const;
const KEYS = ["columns", "rows", "highlight", "reveal", "kicker", "title"];
/** The most columns and rows a table card shows: past them, it is too small to read. */
export const MAX_COLUMNS = 6;
export const MAX_ROWS = 10;

export type Cell = string | number;
export interface TableProps {
  columns: string[];
  rows: Cell[][];
  reveal: typeof TABLE_REVEALS[number];
  /** The marked row, from 1. */
  highlight?: number;
  kicker?: string;
  title?: string;
}

/** Checks `card.table`'s props where the script calls it. */
export function checkTable(value: unknown, extra: readonly string[]): TableProps {
  const word = "card.table()";
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${word} takes an object, as in card.table({ columns: ["Plan", "Price"], rows: [["Free", 0], ["Team", 12]] })`);
  }
  const v = value as Record<string, unknown>;
  const known = [...KEYS, ...extra];
  const unknown = Object.keys(v).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown prop ${JSON.stringify(unknown)}; it takes ${known.join(", ")}`);
  const text = (s: unknown) => typeof s === "string" && s.trim() !== "";
  if (!Array.isArray(v.columns) || v.columns.length < 2 || v.columns.length > MAX_COLUMNS || !v.columns.every(text)) {
    throw new Error(`${word}: columns must be a list of 2 to ${MAX_COLUMNS} non-empty texts, got ${JSON.stringify(v.columns)}`);
  }
  const columns = v.columns as string[];
  if (!Array.isArray(v.rows) || !v.rows.length) throw new Error(`${word}: rows must be a list of rows, each a list of cells, got ${JSON.stringify(v.rows)}`);
  if (v.rows.length > MAX_ROWS) throw new Error(`${word}: ${v.rows.length} rows is too many to read on a card; show at most ${MAX_ROWS}`);
  const rows = v.rows.map((row: unknown, i: number): Cell[] => {
    if (!Array.isArray(row) || row.length !== columns.length) {
      throw new Error(`${word}: rows[${i}] must have ${columns.length} cells, one for each column, got ${JSON.stringify(row)}`);
    }
    return row.map((cell: unknown, j: number) => {
      if (typeof cell === "number" ? !Number.isFinite(cell) : typeof cell !== "string") {
        throw new Error(`${word}: rows[${i}][${j}] must be text or a number, got ${JSON.stringify(cell)}`);
      }
      return cell as Cell;
    });
  });
  if (v.highlight !== undefined && (!Number.isInteger(v.highlight) || (v.highlight as number) < 1 || (v.highlight as number) > rows.length)) {
    throw new Error(`${word}: highlight must be a row's number, from 1 to ${rows.length}, got ${JSON.stringify(v.highlight)}`);
  }
  for (const key of ["kicker", "title"]) {
    if (v[key] !== undefined && !text(v[key])) throw new Error(`${word}: ${key} must be non-empty text, got ${JSON.stringify(v[key])}`);
  }
  if (v.reveal !== undefined && !TABLE_REVEALS.includes(v.reveal as TableProps["reveal"])) {
    throw new Error(`${word}: reveal must be "rows" or "none", got ${JSON.stringify(v.reveal)}`);
  }
  return {
    columns, rows, reveal: (v.reveal as TableProps["reveal"] | undefined) ?? "rows",
    ...(v.highlight ? { highlight: v.highlight as number } : {}),
    ...(v.kicker ? { kicker: v.kicker as string } : {}), ...(v.title ? { title: v.title as string } : {}),
  };
}

/** A number as people read it: thousands grouped, as in en-US. */
const shown = (cell: Cell) => typeof cell === "number" ? cell.toLocaleString("en-US", { maximumFractionDigits: 6 }) : cell;

/** The table card's page body: sized to fit the card, each row shown on the card's clock. */
export function tableBody(raw: Record<string, unknown>, c: { durationMs: number; enterMs: number }): string {
  const p = raw as unknown as TableProps;
  const showing = p.reveal !== "none";
  const start = showing ? c.enterMs + 150 : 0;
  const end = showing ? Math.max(start + 400, c.durationMs * 0.6) : 0;
  const step = p.rows.length > 1 ? (end - start) / (p.rows.length - 1) : 0;
  // A column holding only numbers aligns right, in the mono font.
  const numeric = p.columns.map((_, j) => p.rows.every((row) => typeof row[j] === "number"));
  const align = (j: number) => numeric[j] ? ' class="num"' : "";
  // The size that fits: a card is 96rem by 54rem; the table keeps 82rem across, and the height left under the title.
  const widest = p.columns.map((col, j) => Math.max([...col].length, ...p.rows.map((row) => [...String(shown(row[j]))].length)));
  const height = 54 - 8.4 - (p.title ? 9 : 0) - (p.kicker ? 2.6 : 0);
  const size = Math.min(2.6, 82 / (widest.reduce((a, b) => a + b + 4, 0) * 0.55), height / (p.rows.length + 1) / 2.4).toFixed(3);
  const head = `<tr>${p.columns.map((col, j) => `<th${align(j)}>${esc(col)}</th>`).join("")}</tr>`;
  const body = p.rows.map((row, i) => {
    const mark = p.highlight === i + 1 ? " mark" : "";
    return `<tr class="row${mark}" style="--t:${Math.round(start + i * step)}ms">${row.map((cell, j) => `<td${align(j)}>${esc(String(shown(cell)))}</td>`).join("")}</tr>`;
  }).join("");
  const words = p.kicker || p.title ? `<div class="fr-stack" style="gap:1rem">${p.kicker ? `<span class="fr-kicker fr-enter">${esc(p.kicker)}</span>` : ""}
${p.title ? `<h1 class="fr-title fr-title-m fr-enter fr-d1">${esc(p.title)}</h1>` : ""}</div>` : "";
  return `<style>
.table{width:100%;max-width:${p.columns.length * 22}rem;border-collapse:collapse;font-size:${size}rem;line-height:1.3}
.table th{padding:1em 1.36em;text-align:left;font-size:.74em;font-weight:600;letter-spacing:.04em;color:var(--fr-muted);
  border-bottom:2px solid var(--fr-line)}
.table td{padding:.75em 1em;border-bottom:1px solid var(--fr-line)}
.table .num{text-align:right}
.table td.num{font-family:var(--fr-font-mono);font-variant-numeric:tabular-nums}
.table tr.mark td{background:color-mix(in srgb,var(--fr-accent) 14%,transparent);font-weight:600}
.table tr.mark td:first-child{box-shadow:inset .35rem 0 0 var(--fr-accent)}
${showing ? ".row{animation:fr-rise .6s cubic-bezier(.2,.7,.2,1) var(--t) both}" : ""}
</style><div class="fr-card" style="padding:${words ? "4.4rem" : "4rem"} 7rem 4rem;justify-content:${words ? "flex-start" : "center"};gap:2.6rem">${words}
<table class="table fr-enter-fade"${words ? "" : ' style="margin:0 auto"'}><thead>${head}</thead><tbody>${body}</tbody></table></div>`;
}
