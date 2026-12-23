// Draws cards (GH-76 decisions 003 and 005): the card painter draws each card's page frame by frame, on a frozen
// clock, with only the card's own files to load. Their transitions are the picture's (src/composer/picture.ts).
import { mkdirSync, readFileSync } from "node:fs";
import { isAbsolute, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { Brand } from "../cards/brand.ts";
import { builtInBody } from "../cards/catalog.ts";
import type { CardJob } from "../cards/job.ts";
import { FONTS_PATH, ORIGIN, type PageContext, RUNTIME_PATH, SCRIPT_PATH, builtInPage, customPage, scriptUrl } from "../cards/page.ts";
import { transitionFrames } from "../cards/transition.ts";
import type { CardPainter } from "../ports.ts";
import { FONTS_DIR } from "./fonts.ts";
import { paintAll } from "./painting.ts";

/** The built card runtime, dist/cards/ in the image (GH-290), from here in src/ or in dist/ alike; `npm run build` makes it. */
const RUNTIME_DIR = join(fileURLToPath(new URL("../../../", import.meta.url)), "dist", "cards");

export interface CardRenderOptions {
  /** The file showing the capture's frame `n`. */
  sourceFile(n: number): string;
  /** Where the frames go. */
  work: string;
  scriptsDir: string;
  viewport: [number, number];
  fps: number;
  brand: Brand;
  painter: CardPainter;
}

/** Draws every card; returns the file showing each of its frames, by its id. */
export async function renderCards(jobs: readonly CardJob[], options: CardRenderOptions): Promise<Record<string, string[]>> {
  const { sourceFile, work, scriptsDir, viewport, fps, brand, painter } = options;
  const fonts = {
    ...(brand.fonts?.heading ? { heading: scriptUrl(brand.fonts.heading) } : {}),
    ...(brand.fonts?.body ? { body: scriptUrl(brand.fonts.body) } : {}),
  };
  const logo = brand.logo ? scriptUrl(brand.logo) : undefined;
  const files = await paintAll(painter, jobs.map((job) => {
    const dir = join(work, job.id);
    mkdirSync(dir, { recursive: true });
    const durationMs = job.frames * 1000 / fps;
    const enterMs = transitionFrames(job, fps)[0] * 1000 / fps;
    const context: PageContext = { theme: job.theme, props: job.props, durationMs, enterMs, fonts, ...(logo ? { logo } : {}) };
    const html = job.kind === "custom"
      ? customPage(context, readFileSync(join(scriptsDir, job.page!), "utf8"))
      : builtInPage(context, builtInBody(job.kind, job.props, { ...context, ...(job.chapter ? { chapter: job.chapter } : {}) }));
    const url = job.kind === "custom" ? `${ORIGIN}${scriptUrl(job.page!)}` : `${ORIGIN}/card.html`;
    const before = sourceFile(Math.max(0, job.frame - 1));
    return { name: `card.${job.kind}()`, url, html, file: (path: string) => fileFor(path, before, scriptsDir), viewport, scale: 1,
      times: Array.from({ length: job.frames }, (_, i) => i * 1000 / fps), frame: (i: number) => join(dir, `${String(i).padStart(5, "0")}.jpg`) };
  }));
  return Object.fromEntries(jobs.map((job, i) => [job.id, files[i]]));
}

/**
 * The file a card page may load for a path on the card origin (GH-76 decision 003): the skip card's backdrop, a
 * bundled font, the card runtime (GH-244 decision 002), or a file inside the scripts folder; nothing else.
 */
export function fileFor(pathname: string, backdrop: string, scriptsDir: string): string | undefined {
  if (pathname === "/fr/backdrop.png") return backdrop;
  if (pathname.startsWith(RUNTIME_PATH)) {
    const name = pathname.slice(RUNTIME_PATH.length);
    return /^(chunks\/)?[\w.-]+\.(js|css)$/.test(name) ? join(RUNTIME_DIR, name) : undefined;
  }
  if (pathname.startsWith(FONTS_PATH)) {
    const name = pathname.slice(FONTS_PATH.length);
    return /^[A-Za-z]+\.woff2$/.test(name) ? join(FONTS_DIR, name) : undefined;
  }
  if (!pathname.startsWith(SCRIPT_PATH)) return undefined;
  let path: string;
  try { path = decodeURIComponent(pathname.slice(SCRIPT_PATH.length)); } catch { return undefined; }
  const file = resolve(scriptsDir, path);
  const inside = relative(scriptsDir, file);
  return inside && !inside.startsWith("..") && !isAbsolute(inside) ? file : undefined;
}
