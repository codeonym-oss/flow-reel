// The first phase: replays a script through the integration while filming the app, and writes the capture and the
// cue sheet. It runs in the composer's container; it is the only phase that runs the script.
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { type Brand, checkBrandFiles, scriptFile } from "../cards/brand.ts";
import { fileHash } from "../cards/catalog.ts";
import { KEYS_MS, keyCaps, overlayRequest } from "../cards/overlays.ts";
import { cardRequest, cardWords } from "../cards/words.ts";
import { checkDiagram } from "../media/diagrams.ts";
import { checkFormulas } from "../media/formulas.ts";
import { zoomOutEvent, zoomOutSettings } from "../effects.ts";
import { keepFailed } from "../failed.ts";
import { FPS } from "../capture.ts";
import { captureFrames, forgetBefore } from "../media/capture-frames.ts";
import { type Film, startFilm } from "../media/film.ts";
import type { Around, Holds } from "../holds.ts";
import { type InterruptCall, interruptSettings } from "../interrupt.ts";
import type { Integration, Session, Stage } from "../ports.ts";
import type { Report } from "../progress.ts";
import type { CueSheet } from "../schema/cues.ts";
import type { ComposerEvent } from "../schema/events.ts";
import { CAPTURE_DIR, CUES_FILE } from "../schema/files.ts";
import { cutStepPictures, stepFrames } from "../media/step-pictures.ts";
import { soundLogger } from "../sounds.ts";
import { stepTimer } from "../steps.ts";

// A still moment before the first step and after the last (story decision 009).
const LEAD_IN_MS = 500;
const TAIL_MS = 500;
export interface RecordJob {
  /** The scripts folder; the script's files and the brand's are inside it. */
  scriptsDir: string;
  /** The script's path in the scripts folder, with forward slashes. */
  script: string;
  /** How cards and overlays look (GH-76 decision 006); its paths are relative to the scripts folder. */
  brand: Brand;
  /** Where the capture and the cue sheet go. */
  out: string;
}

/** Who watches the app while a script runs: they are given its film, and its session to play their input on. */
export interface Live { session(session: Session | undefined): void; filming(film: Film | undefined): void }

/** The audio files music can be (GH-266): what ffmpeg in the composer image decodes. */
const MUSIC_TYPES = [".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac", ".wav"];

const ARCH: Record<string, string> = { x64: "amd64", arm64: "arm64" };

export async function record({ scriptsDir, script: path, brand, out }: RecordJob, integration: Integration, report: Report, holds?: Holds,
  unattended = false, live?: Live): Promise<void> {
  const file = join(scriptsDir, path);
  const script = await integration.load(file);
  checkBrandFiles(scriptsDir, brand);
  const { viewport } = script;
  const music = script.music && { ...scriptFile({ root: scriptsDir, dir: dirname(file) }, script.music.file, "music", MUSIC_TYPES), volume: script.music.volume };
  const capture = join(out, CAPTURE_DIR);
  let replayed: Awaited<ReturnType<typeof replay>>;
  const session = await script.open();
  try {
    live?.session(session);
    replayed = await replay(session, { capture, viewport, scriptsDir, dir: dirname(file), brand, report, holds, unattended, live });
  } catch (error) {
    await keepFailed(error, session, out, path, viewport);
    throw error;
  } finally {
    live?.session(undefined);
    await session.close();
  }
  const { steps, events, cutMs, frames, changes } = replayed;
  const cues: CueSheet = {
    version: 1,
    script: { file: path, sha256: createHash("sha256").update(readFileSync(file)).digest("hex") },
    integration: integration.name,
    platform: `linux/${ARCH[process.arch] ?? process.arch}`,
    viewport, fps: FPS, autoZoom: script.autoZoom,
    ...(music ? { music: { file: music.inside, sha256: fileHash(music.file), volume: music.volume } } : {}),
    capture: { dir: CAPTURE_DIR, frames, cutMs, changes },
    steps, events,
  };
  writeFileSync(join(out, CUES_FILE), `${JSON.stringify(cues, null, 2)}\n`);
  // A picture of each step, for the studio's score; without them the score shows its lines only (GH-139 decision 003).
  try { cutStepPictures(captureFrames(capture).file, stepFrames(steps, cutMs, FPS, frames), out); }
  catch (error) { console.warn(`flow-reel: no step pictures: ${(error as Error).message}`); }
}

/**
 * The words a script's run is given, on a clock, its steps timed by `timer`: a recording's and a check's are the same.
 * An interrupt asks through `holds`, `around` it the capture stops; `unattended`, nobody answers (GH-224 decision 003).
 */
export function stageOf({ clock, events, timer, scriptsDir, dir, brand, holds, around, unattended = false }: { clock: { now(): number };
  events: ComposerEvent[]; timer: ReturnType<typeof stepTimer>; scriptsDir: string; dir: string; brand: Brand; holds?: Holds;
  around?: Around; unattended?: boolean }): Stage {
  // The values typed for secret interrupts, kept in memory only.
  const secrets: string[] = [];
  return { clock, events, fps: FPS, comment: timer.comment, action: timer.action,
    secret: (text) => secrets.some((value) => text.includes(value)),
    sound: soundLogger(clock, events),
    speedUp: (factor, run) => timer.speedUp(factor, run, events),
    skip: (run, options) => timer.skip(run, options, events),
    checkEffect: timer.outsideSkip,
    // A card is an action of its step, inserted into the video (GH-76 decision 002).
    card: cardWords(async (word, args) => {
      timer.outsideStretch(`card.${word}`);
      const request = cardRequest(word, args, { root: scriptsDir, dir }, brand);
      if (request.card === "diagram") {
        const beats = request.props.beats as { through?: number }[] | undefined;
        await checkDiagram(request.props.diagram as string, beats?.map((b) => b.through));
      }
      if (request.card === "formula") await checkFormulas(request.props.formulas as string[]);
      // Beats (GH-324 decision 001): the first sentence opens the card's step, and each other one is a step with no
      // action, said while the card shows; the script's next action opens a step of its own.
      const says = (request.props.beats as (string | { say: string })[] | undefined)?.map((b) => typeof b === "string" ? b : b.say) ?? [];
      if (says.length) timer.comment(says[0]);
      await timer.action(async () => { events.push({ t: clock.now(), ...request }); });
      for (const say of says.slice(1)) {
        timer.comment(say);
        await timer.action(async () => {});
      }
      if (says.length) await timer.close();
    }),
    async interrupt(message, options, appeared) {
      const settings = interruptSettings(message, options as InterruptCall | undefined);
      timer.outsideStretch("interrupt");
      if (unattended || !holds) {
        if (settings.autoResolve) return settings.default;
        throw new Error(`interrupt("${settings.message}") needs a person, and nobody answers an unattended run`);
      }
      const { message: text, input, timeout, autoResolve, until } = settings;
      const value = await timer.action(async () => await holds.ask({ step: timer.steps.length, message: text, ...(input ? { input } : {}),
        ...(timeout === undefined ? {} : { timeout }), autoResolve, ...(until ? { until: true } : {}) }, around, appeared) ?? settings.default);
      if (input === "secret" && value) secrets.push(value);
      return value;
    },
    // A press shows its keys on the screen for a moment, over the actions after it (GH-284).
    keys(combo, run) {
      const caps = keyCaps(combo);
      return timer.keys(run, (t) => caps && { t, type: "overlay", overlay: "keys", props: { keys: caps }, ms: KEYS_MS, theme: brand.theme ?? "ink", durationMs: KEYS_MS }, events);
    },
    // An overlay is an action of its step, shown until the script's next action (GH-76 decision 007).
    async overlay(kind, props, options, bounds) {
      const word = `${kind}()`;
      const request = overlayRequest(kind, word, props, options, brand);
      await timer.overlay(kind, (t) => ({ t, type: "overlay", overlay: kind, ...request, durationMs: 0 }), events, bounds && (async () => {
        const box = await bounds();
        if (!box) throw new Error(`${word}: the element has no box on the page; is it visible?`);
        return { x: Math.round(box.x), y: Math.round(box.y), width: Math.round(box.width), height: Math.round(box.height) };
      }));
    },
  };
}

/** Replays the open script while filming it into `capture`; its times come back on the video's clock, `cutMs` into the capture. */
async function replay(session: Session, { capture, viewport, scriptsDir, dir, brand, report, holds, unattended, live }: { capture: string;
  viewport: [number, number]; scriptsDir: string; dir: string; brand: Brand; report: Report; holds?: Holds; unattended: boolean; live?: Live }) {
  const events: ComposerEvent[] = [];
  const film = await startFilm(capture, FPS, (shot) => session.film(shot));
  live?.filming(film);
  // The video starts once the script reaches its first action, or logs its first sound or effect: what it does before,
  // such as redacting, is done by the video's first frame however long it took (GH-225 decision 002).
  let started: Promise<number> | undefined;
  const start = () => started ??= (async () => {
    // The still moment counts from the video's first frame, however long its picture takes.
    const [frame] = await Promise.all([film.fresh(), sleep(LEAD_IN_MS)]);
    return frame;
  })();
  // Each click and typing with a box is also reported, for the live picture's target (GH-138 decision 004).
  const [width, height] = viewport;
  const log = events.push.bind(events);
  events.push = (...added: ComposerEvent[]) => {
    for (const event of added) {
      if ((event.type === "click" || event.type === "type") && event.bounds) {
        const { x, y, width: w, height: h } = event.bounds;
        report({ type: "target", target: event.target, box: [x / width, y / height, w / width, h / height] });
      }
    }
    start().catch(() => {}); // waited for, and reported, when the script ends
    return log(...added);
  };
  // While the run is held, the film and the script's clock stand still (GH-222 decision 001).
  const around: Around = { pause: async () => film.pause(), resume: async () => film.resume() };
  let videoMs: number | undefined;
  const timer = stepTimer({ clock: film, idle: () => session.idle(), opened: ({ startMs, ...step }) => {
    // On the video's clock as near as it is known: the first step opens as the lead-in ends (GH-139 decision 001).
    videoMs ??= startMs - LEAD_IN_MS;
    report({ type: "step", ...step, t: Math.max(0, Math.round(startMs - videoMs)) });
  },
    gate: holds && ((index) => holds.before(index, around)), ready: start });
  let filmed: Awaited<ReturnType<typeof film.stop>>;
  try {
    await session.run(stageOf({ clock: film, events, timer, scriptsDir, dir, brand, holds, around, unattended }));
    // A zoom the script never zoomed out of eases out as the script ends (story decision 011).
    const lastZoom = events.findLast((e) => e.type === "zoom");
    if (lastZoom?.type === "zoom" && lastZoom.zoom === "in") {
      events.push(zoomOutEvent(film.now(), zoomOutSettings()));
    }
    await start();
    await timer.finish();
    await sleep(TAIL_MS);
  } finally {
    live?.filming(undefined);
    filmed = await film.stop();
  }
  // The pictures from before the video, when nothing was covered yet, aren't kept.
  const cutFrames = await start();
  const cutMs = cutFrames * 1000 / FPS;
  forgetBefore(capture, cutFrames);
  for (const s of timer.steps) {
    s.startMs = Math.round(s.startMs - cutMs);
    s.actionEndMs = Math.round(s.actionEndMs - cutMs);
    s.endMs = Math.round(s.endMs - cutMs);
  }
  // The sound or effect that started the video falls just before that frame.
  for (const e of events) e.t = Math.max(0, e.t - cutMs);
  return { steps: timer.steps, events, cutMs, frames: filmed.frames, changes: filmed.changes.filter((n) => n >= cutFrames) };
}
