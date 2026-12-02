// The chart card (GH-248): a bar, line or donut chart from the script's data, drawn as SVG in the card's theme and
// grown with CSS animations timed like every build (GH-245 decision 003). Nothing runs in the page, so its frames
// depend only on its props.
import { esc } from "./page.ts";

export const CHART_KINDS = ["bar", "line", "donut"] as const;
export const CHART_REVEALS = ["grow", "none"] as const;
const KEYS = ["kind", "labels", "series", "unit", "reveal", "kicker", "title"];
const MAX_LABELS = 24;
const MAX_SERIES = 6;

export interface ChartProps {
  kind: typeof CHART_KINDS[number];
  labels: string[];
  series: { name?: string; values: number[] }[];
  unit?: string;
  reveal: typeof CHART_REVEALS[number];
  kicker?: string;
  title?: string;
}

/** Checks `card.chart`'s props where the script calls it. */
export function checkChart(value: unknown, extra: readonly string[]): ChartProps {
  const word = "card.chart()";
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new Error(`${word} takes an object, as in card.chart({ kind: "bar", labels: ["2.3", "2.4"], series: [{ values: [820, 490] }] })`);
  }
  const v = value as Record<string, unknown>;
  const known = [...KEYS, ...extra];
  const unknown = Object.keys(v).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown prop ${JSON.stringify(unknown)}; it takes ${known.join(", ")}`);
  if (!CHART_KINDS.includes(v.kind as ChartProps["kind"])) {
    throw new Error(`${word}: kind must be ${CHART_KINDS.map((k) => JSON.stringify(k)).join(", ")}, got ${JSON.stringify(v.kind)}`);
  }
  const kind = v.kind as ChartProps["kind"];
  const text = (x: unknown) => typeof x === "string" && x.trim() !== "";
  if (!Array.isArray(v.labels) || !v.labels.length || v.labels.length > MAX_LABELS || !v.labels.every(text)) {
    throw new Error(`${word}: labels must be 1 to ${MAX_LABELS} pieces of text, got ${JSON.stringify(v.labels)}`);
  }
  const labels = v.labels as string[];
  if (!Array.isArray(v.series) || !v.series.length || v.series.length > MAX_SERIES) {
    throw new Error(`${word}: series must be 1 to ${MAX_SERIES} objects, as in [{ name: "p95", values: [820, 490] }], got ${JSON.stringify(v.series)}`);
  }
  const given = v.series as unknown[];
  if (kind === "donut" && given.length > 1) throw new Error(`${word}: a donut takes one series, got ${given.length}`);
  const series = given.map((s, i) => {
    const where = `${word}: series[${i}]`;
    if (typeof s !== "object" || s === null || Array.isArray(s)) throw new Error(`${where} must be an object with values, got ${JSON.stringify(s)}`);
    const { name, values, ...rest } = s as Record<string, unknown>;
    const odd = Object.keys(rest)[0];
    if (odd) throw new Error(`${where}: unknown key ${JSON.stringify(odd)}; it takes name and values`);
    if (name !== undefined && !text(name)) throw new Error(`${where}: name must be non-empty text, got ${JSON.stringify(name)}`);
    if (name === undefined && given.length > 1) throw new Error(`${where} needs a name, for the legend`);
    if (!Array.isArray(values) || !values.every((n) => typeof n === "number" && Number.isFinite(n))) {
      throw new Error(`${where}: values must be numbers, got ${JSON.stringify(values)}`);
    }
    if (values.length !== labels.length) throw new Error(`${where} has ${values.length} values for ${labels.length} labels`);
    if (kind === "donut" && values.some((n) => n < 0)) throw new Error(`${where}: a donut's values can't be negative`);
    return { ...(name !== undefined ? { name: name as string } : {}), values: values as number[] };
  });
  if (kind === "donut" && series[0].values.every((n) => n === 0)) throw new Error(`${word}: a donut's values add up to 0`);
  for (const key of ["unit", "kicker", "title"]) {
    if (v[key] !== undefined && !text(v[key])) throw new Error(`${word}: ${key} must be non-empty text, got ${JSON.stringify(v[key])}`);
  }
  if (v.reveal !== undefined && !CHART_REVEALS.includes(v.reveal as ChartProps["reveal"])) {
    throw new Error(`${word}: reveal must be "grow" or "none", got ${JSON.stringify(v.reveal)}`);
  }
  return {
    kind, labels, series, reveal: (v.reveal as ChartProps["reveal"] | undefined) ?? "grow",
    ...(v.unit ? { unit: v.unit as string } : {}), ...(v.kicker ? { kicker: v.kicker as string } : {}), ...(v.title ? { title: v.title as string } : {}),
  };
}

/** Colours after the accent that read on dark and light backgrounds alike. */
// Seven hues about 45° apart, so at most two fall near any accent and six series always have colours.
const OTHERS = ["#f2a541", "#e5677c", "#3fb59a", "#9b7cf0", "#4fb3e8", "#d98ad8", "#b5cf4a"];

/** A colour's hue, 0 to 360. */
function hue(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b), d = max - Math.min(r, g, b);
  if (!d) return 0;
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return (h * 60 + 360) % 360;
}

/** The series' colours: the theme's accent first, then the others whose hue is far enough from it to tell apart. */
export function seriesColours(accent: string): string[] {
  const near = (c: string) => { const d = Math.abs(hue(c) - hue(accent)); return Math.min(d, 360 - d) < 45; };
  return ["var(--fr-accent)", ...OTHERS.filter((c) => !near(c))].slice(0, 6);
}
const W = 1600;
const H = 640;

/** A number with its unit: `490 ms`, `40%`. */
export function formatValue(n: number, unit?: string): string {
  const s = n.toLocaleString("en-US", { maximumFractionDigits: Math.abs(n) >= 100 ? 0 : 2 });
  return unit ? (/^[%°]/.test(unit) ? s + unit : `${s} ${unit}`) : s;
}

/** Round steps for an axis from `low` to `high`, about four of them. */
function ticks(low: number, high: number): number[] {
  const raw = (high - low) / 4 || 1;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * power).find((s) => s >= raw)!;
  const out: number[] = [];
  for (let t = Math.floor(low / step) * step; t <= Math.ceil(high / step) * step + step / 2; t += step) out.push(Number(t.toPrecision(12)));
  return out;
}

/** The chart card's page body: the SVG and its animations, timed from the page context. */
export function chartBody(raw: Record<string, unknown>, c: { durationMs: number; enterMs: number; theme: { accent: string } }): string {
  const p = raw as unknown as ChartProps;
  const COLOURS = seriesColours(c.theme.accent);
  const grow = p.reveal !== "none";
  const start = grow ? c.enterMs + 150 : 0;
  const end = grow ? Math.max(start + 400, c.durationMs * 0.6) : 0;
  const words = p.kicker || p.title ? `<div class="fr-stack" style="gap:1rem">${p.kicker ? `<span class="fr-kicker fr-enter">${esc(p.kicker)}</span>` : ""}
${p.title ? `<h1 class="fr-title fr-title-m fr-enter fr-d1">${esc(p.title)}</h1>` : ""}</div>` : "";
  const legend = p.kind === "donut" ? "" : p.series.length > 1
    ? `<div class="legend fr-enter fr-d2">${p.series.map((s, i) => `<span><i style="background:${COLOURS[i]}"></i>${esc(s.name)}</span>`).join("")}</div>` : "";
  const svg = p.kind === "donut" ? donut(p, start, end, COLOURS) : axes(p, start, end, COLOURS);
  return `<style>
.chart{flex:1;min-height:0;display:flex;flex-direction:column;gap:1.6rem}
.chart svg{flex:1;min-height:0;width:100%;overflow:visible}
.chart text{font-family:var(--fr-font-body);fill:var(--fr-muted)}
.chart .value{fill:var(--fr-fg);font-weight:600}
.legend{display:flex;gap:2.4rem;color:var(--fr-muted);font-size:1.3rem}
.legend span{display:flex;align-items:center;gap:.7rem}
.legend i{width:1.1rem;height:1.1rem;border-radius:.3rem}
.bar{transform-box:fill-box;animation:fr-bar var(--d) cubic-bezier(.2,.8,.2,1) var(--t) both}
@keyframes fr-bar{from{transform:scaleY(0)}to{transform:none}}
.draw{animation:fr-draw var(--d) cubic-bezier(.4,0,.2,1) var(--t) both}
@keyframes fr-draw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.slice{animation:fr-slice var(--d) linear var(--t) both}
@keyframes fr-slice{from{stroke-dasharray:0 1}}
.show{animation:fr-fade .35s ease-out var(--t) both}
</style><div class="fr-card" style="padding:${words ? "4.4rem" : "4rem"} 7rem 4rem;justify-content:flex-start;gap:2.6rem">${words}
<div class="chart">${legend}${svg}</div></div>`;
}

const timing = (t: number, d: number) => `style="--t:${Math.round(t)}ms;--d:${Math.round(d)}ms"`;

/** A bar or line chart, with a value axis from its data (and 0). */
function axes(p: ChartProps, start: number, end: number, COLOURS: string[]): string {
  const all = p.series.flatMap((s) => s.values);
  const marks = ticks(Math.min(0, ...all), Math.max(0, ...all));
  const [low, high] = [marks[0], marks.at(-1)!];
  const left = 150, right = W - 20, top = 50, bottom = H - 70;
  const y = (n: number) => bottom - (n - low) / (high - low || 1) * (bottom - top);
  const slot = (right - left) / p.labels.length;
  const x = (i: number) => left + slot * (i + 0.5);
  const grid = marks.map((m) => `<line x1="${left}" x2="${right}" y1="${y(m)}" y2="${y(m)}" stroke="var(--fr-line)" stroke-width="${m === 0 ? 3 : 1.5}"/>
<text x="${left - 22}" y="${y(m) + 9}" text-anchor="end" font-size="26">${esc(formatValue(m, p.unit))}</text>`).join("");
  const names = p.labels.map((l, i) => `<text x="${x(i)}" y="${bottom + 48}" text-anchor="middle" font-size="28">${esc(l)}</text>`).join("");
  const span = end - start;
  const marksOut: string[] = [];
  if (p.kind === "bar") {
    const count = p.labels.length * p.series.length;
    const width = Math.min(160, slot * 0.72 / p.series.length);
    const step = span / count;
    p.labels.forEach((_, i) => p.series.forEach((s, k) => {
      const n = s.values[i];
      const bx = x(i) - width * p.series.length / 2 + k * width;
      const [y0, y1] = [y(Math.max(0, n)), y(Math.min(0, n))];
      const t = start + (i * p.series.length + k) * step;
      const d = Math.min(800, Math.max(300, step * 2.5));
      marksOut.push(`<rect class="${span ? "bar" : ""}" x="${bx + 4}" y="${y0}" width="${width - 8}" height="${Math.max(2, y1 - y0)}" rx="6"
fill="${COLOURS[k]}" style="--t:${Math.round(t)}ms;--d:${Math.round(d)}ms;transform-origin:${n < 0 ? "top" : "bottom"}"/>`);
      marksOut.push(`<text class="value ${span ? "show" : ""}" ${timing(t + d * 0.7, 0)} x="${bx + width / 2}" y="${n < 0 ? y1 + 36 : y0 - 14}" text-anchor="middle" font-size="${width > 70 ? 28 : 22}">${esc(formatValue(n, p.unit))}</text>`);
    }));
  } else {
    const every = p.series.length === 1 && p.labels.length <= 12;
    p.series.forEach((s, k) => {
      const t = start + k * span * 0.15;
      const d = span - k * span * 0.15;
      const path = s.values.map((n, i) => `${i ? "L" : "M"}${x(i)},${y(n)}`).join("");
      marksOut.push(`<path class="${span ? "draw" : ""}" ${timing(t, d)} d="${path}" fill="none" stroke="${COLOURS[k]}" stroke-width="6" stroke-linejoin="round" stroke-linecap="round" pathLength="1" stroke-dasharray="1"/>`);
      s.values.forEach((n, i) => {
        const at = t + d * (s.values.length > 1 ? i / (s.values.length - 1) : 1);
        marksOut.push(`<circle class="${span ? "show" : ""}" ${timing(at, 0)} cx="${x(i)}" cy="${y(n)}" r="10" fill="var(--fr-bg)" stroke="${COLOURS[k]}" stroke-width="5"/>`);
        if (every || i === s.values.length - 1) {
          marksOut.push(`<text class="value ${span ? "show" : ""}" ${timing(at, 0)} x="${x(i)}" y="${y(n) - 26}" text-anchor="middle" font-size="26">${esc(formatValue(n, p.unit))}</text>`);
        }
      });
    });
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${grid}${names}${marksOut.join("")}</svg>`;
}

/** A donut of one series' shares, its total in the middle and a legend of labels with their shares beside it. */
function donut(p: ChartProps, start: number, end: number, COLOURS: string[]): string {
  const values = p.series[0].values;
  const total = values.reduce((a, b) => a + b, 0);
  const cx = 420, cy = H / 2, r = 230;
  const span = end - start;
  let at = 0;
  const slices = values.map((n, i) => {
    const share = n / total;
    const t = start + at * span;
    const slice = `<circle class="${span ? "slice" : ""}" cx="${cx}" cy="${cy}" r="${r}" fill="none"
stroke="${COLOURS[i % COLOURS.length]}" stroke-width="90" pathLength="1" stroke-dasharray="${share} 1"
transform="rotate(${-90 + at * 360} ${cx} ${cy})" style="--t:${Math.round(t)}ms;--d:${Math.round(Math.max(1, share * span))}ms"/>`;
    at += share;
    return slice;
  }).join("");
  const rows = p.labels.map((l, i) => {
    const t = start + span * values.slice(0, i + 1).reduce((a, b) => a + b, 0) / total;
    return `<g class="${span ? "show" : ""}" ${timing(t, 0)}><rect x="860" y="${150 + i * 64}" width="30" height="30" rx="7" fill="${COLOURS[i % COLOURS.length]}"/>
<text x="912" y="${175 + i * 64}" font-size="30" style="fill:var(--fr-fg)">${esc(l)}</text>
<text class="value" x="${W - 40}" y="${175 + i * 64}" text-anchor="end" font-size="30">${Math.round(values[i] / total * 100)}%</text></g>`;
  }).join("");
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet">${slices}
<text class="value" x="${cx}" y="${cy + 16}" text-anchor="middle" font-size="52">${esc(formatValue(total, p.unit))}</text>${rows}</svg>`;
}
