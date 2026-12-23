// What each frame of the video shows, worked out before anything is drawn. Pure: the projector (src/adapters/chromium/projector.ts)
// draws these descriptions, and two frames with the same description are the same picture.
import type { Transition } from "./cards/brand.ts";
import type { CardJob } from "./cards/job.ts";
import { transitionFrames } from "./cards/transition.ts";
import { planPolish } from "./polish.ts";
import type { ComposerEvent } from "./schema/events.ts";
import type { Timeline } from "./timeline.ts";

/** One frame of the timeline: a frame of the capture, or frame `at` of a card. */
export type Shown = { source: number } | { card: string; at: number };

/** The timeline's frames in order: spans of the capture, repeated frames (holds), sped-up stretches and cards. */
export function shownFrames(timeline: Timeline): Shown[] {
  const shown: Shown[] = [];
  let from = 0;
  const span = (to: number) => { for (; from < to; from++) shown.push({ source: from }); };
  // At one frame, insertions play before a stretch or a skip; they never overlap one.
  const cuts = [
    ...timeline.insertions.map((insertion) => ({ frame: insertion.frame, later: 0, insertion })),
    ...timeline.stretches.map((stretch) => ({ frame: stretch.frame, later: 1, stretch })),
    ...timeline.skips.map((skip) => ({ frame: skip.frame, later: 1, skip })),
  ].sort((a, b) => a.frame - b.frame || a.later - b.later);
  for (const cut of cuts) {
    span(cut.frame);
    if ("insertion" in cut) {
      const { frame, frames, card } = cut.insertion;
      for (let at = 0; at < frames; at++) shown.push(card ? { card: card.id, at } : { source: frame - 1 });
    } else if ("stretch" in cut) {
      // Output frame i is source frame floor(i × factor) (GH-61 decision 008).
      const { frame, frames, kept, factor } = cut.stretch;
      for (let i = 0; i < kept; i++) shown.push({ source: frame + Math.floor(i * factor) });
      from = frame + frames;
    } else from = cut.skip.frame + cut.skip.frames;
  }
  span(timeline.sourceFrames);
  return shown.slice(timeline.cutFrames);
}

/** An overlay's pictures: where it starts, how many frames it shows for, and which layer it is drawn on. */
export interface OverlaySpan { startMs: number; frames: number; layer: "app" | "screen" }

/** Everything one frame shows, bottom to top. Lengths are in video pixels, `crop` in shares of the app's picture. */
export interface FramePicture {
  /** The app's frame, or the card's with the app's frames on either side of it while a transition plays. */
  source?: number;
  card?: { id: string; at: number; mix?: { transition: Transition; k: number; other: number; entering: boolean } };
  crop: [left: number, top: number, share: number];
  cursor?: [x: number, y: number];
  ripples?: { x: number; y: number; radius: number; opacity: number }[];
  overlays?: [index: number, frame: number, layer: "app" | "screen"][];
  flash?: [color: string, opacity: number];
  badge?: [factor: number, opacity: number];
}

export interface PictureOptions {
  viewport: [number, number];
  /** The capture's size, in pixels. */
  source: [number, number];
  timeline: Timeline;
  autoZoom: boolean;
  cards: readonly CardJob[];
  overlays: readonly OverlaySpan[];
}

const BADGE_FADE_MS = 200;
const round = (n: number, places = 5) => Number(n.toFixed(places));

/** Describes every frame of the video. */
export function planPicture(events: readonly ComposerEvent[], { viewport, source, timeline, autoZoom, cards, overlays }: PictureOptions): FramePicture[] {
  const { fps } = timeline;
  const shown = shownFrames(timeline);
  const polish = planPolish(events, { viewport, source, fps, frames: shown.length, autoZoom, stretches: timeline.stretches,
    cardSpans: timeline.cards.map(({ startMs, endMs }) => ({ startMs, endMs })) });
  const jobs = new Map(cards.map((job) => [job.id, job]));
  const flashes = events.flatMap((e) => e.type === "flash" ? [e] : []);
  const starts = overlays.map((o) => Math.round(o.startMs * fps / 1000));
  return shown.map((what, n): FramePicture => {
    const t = n * 1000 / fps;
    const view = polish.frame(n);
    const picture: FramePicture = { crop: view.crop.map((v) => round(v)) as FramePicture["crop"] };
    if ("source" in what) picture.source = what.source;
    else picture.card = { id: what.card, at: what.at, ...mixAt(jobs.get(what.card), what.at, fps, timeline.sourceFrames) };
    if (!view.hidden) {
      picture.cursor = [round(view.cursor[0], 2), round(view.cursor[1], 2)];
      if (view.ripples.length) picture.ripples = view.ripples;
    }
    const over = overlays.flatMap((o, i): NonNullable<FramePicture["overlays"]> =>
      n >= starts[i] && n < starts[i] + o.frames ? [[i, n - starts[i], o.layer]] : []);
    if (over.length) picture.overlays = over;
    // The first frame at or after a flash is wholly its colour (GH-32 decision 002).
    for (const e of flashes) {
      const into = (n - Math.ceil(e.t * fps / 1000 - 1e-9)) * 1000 / fps;
      if (into >= 0 && into < e.ms) picture.flash = [e.color, round(1 - into / e.ms)];
    }
    const stretch = timeline.stretches.find((s) => t >= s.startMs - 0.5 && t < s.endMs - 0.5);
    if (stretch) {
      const fade = Math.min(BADGE_FADE_MS, (stretch.endMs - stretch.startMs) / 2);
      picture.badge = [stretch.factor, round(Math.max(0, Math.min(1, (t - stretch.startMs) / fade, (stretch.endMs - t) / fade)))];
    }
    return picture;
  });
}

/** The transition a card's frame is in, against the app's frame before or after the card. */
function mixAt(job: CardJob | undefined, at: number, fps: number, sourceFrames: number): Pick<NonNullable<FramePicture["card"]>, "mix"> {
  if (!job) return {};
  const [enter, exit] = transitionFrames(job, fps);
  const before = Math.max(0, job.frame - 1);
  if (job.enter !== "cut" && at < enter) return { mix: { transition: job.enter, k: round(at / enter), other: before, entering: true } };
  const out = at - (job.frames - exit);
  // A card at the capture's end goes out to the last frame there is.
  if (job.exit !== "cut" && out >= 0) return { mix: { transition: job.exit, k: round(out / exit), other: Math.min(job.frame, sourceFrames - 1), entering: false } };
  return {};
}
