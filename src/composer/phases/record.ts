// The first phase: replays a script through the integration while capturing the display, and writes the capture and the
// cue sheet. It runs in the composer's container; it is the only phase that runs the script.
import { createHash } from "node:crypto";
import { readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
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
import { screenFor, startDisplay } from "../media/display.ts";
import { FPS, type Recording, durationMs, firstFrameOfColour, joinCaptures, startRecording, videoFrames } from "../media/recording.ts";
import type { Around, Holds } from "../holds.ts";
import { type InterruptCall, interruptSettings } from "../interrupt.ts";
import type { Integration, Session, Stage } from "../ports.ts";
import type { Report } from "../progress.ts";
import type { CueSheet } from "../schema/cues.ts";
import type { ComposerEvent } from "../schema/events.ts";
import { CAPTURE_FILE, CUES_FILE } from "../schema/files.ts";
import { cutStepPictures, stepFrames } from "../media/step-pictures.ts";
import { soundLogger } from "../sounds.ts";
import { stepTimer } from "../steps.ts";

// A still moment before the first step and after the last (story decision 009).
const LEAD_IN_MS = 500;
const TAIL_MS = 500;
// More than this share of the wall-clock recording missing from the capture means ffmpeg fell behind (decision 007).
const MAX_SHORTFALL = 0.03;
// A pixel takes about 100 ms to reach the capture after the composer acts (drawing, Xvfb, x11grab), and it varies by
// machine. So each run flashes a full-screen marker, finds its first frame in the capture, and shifts every time by
// the measured delay; the video starts at CUT_MS, after the marker.
const MARK_AT_MS = 200;
const MARK_HOLD_MS = 200;
const CUT_MS = 1000;
// The script starts once the marker has been gone this long; what it logs before CUT_MS starts the video there.
const SCRIPT_AT_MS = 700;
const MARK_RGB: [number, number, number] = [0, 255, 0];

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

/** The audio files music can be (GH-266): what ffmpeg in the composer image decodes. */
const MUSIC_TYPES = [".mp3", ".m4a", ".aac", ".ogg", ".opus", ".flac", ".wav"];

const ARCH: Record<string, string> = { x64: "amd64", arm64: "arm64" };

export async function record({ scriptsDir, script: path, brand, out }: RecordJob, integration: Integration, report: Report, holds?: Holds,
  unattended = false): Promise<void> {
  const file = join(scriptsDir, path);
  const script = await integration.load(file);
  checkBrandFiles(scriptsDir, brand);
  const { viewport } = script;
  const music = script.music && { ...scriptFile({ root: scriptsDir, dir: dirname(file) }, script.music.file, "music", MUSIC_TYPES), volume: script.music.volume };
  const capture = join(out, CAPTURE_FILE);
  const display = await startDisplay(viewport);
  let replayed: Awaited<ReturnType<typeof replay>>;
  try {
    const session = await script.open();
    try { replayed = await replay(session, { capture, viewport, scriptsDir, dir: dirname(file), brand, report, holds, unattended }); }
    catch (error) {
      await keepFailed(error, session, out, path, viewport);
      throw error;
    } finally { await session.close(); }
  } finally {
    display.kill();
  }
  const { steps, events, cutMs, gaps } = replayed;
  const cues: CueSheet = {
    version: 1,
    script: { file: path, sha256: createHash("sha256").update(readFileSync(file)).digest("hex") },
    integration: integration.name,
    platform: `linux/${ARCH[process.arch] ?? process.arch}`,
    viewport, fps: FPS, autoZoom: script.autoZoom,
    ...(music ? { music: { file: music.inside, sha256: fileHash(music.file), volume: music.volume } } : {}),
    capture: { file: CAPTURE_FILE, frames: videoFrames(capture), cutMs, ...(gaps.length ? { gaps } : {}) },
    steps, events,
  };
  writeFileSync(join(out, CUES_FILE), `${JSON.stringify(cues, null, 2)}\n`);
  // A picture of each step, for the studio's score; without them the score shows its lines only (GH-139 decision 003).
  try { cutStepPictures(capture, stepFrames(steps, cutMs, FPS, cues.capture.frames), out); }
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

/** A part of the capture: a hold while recording ends one, going on starts the next (GH-222 decision 001). */
interface Part { file: string; recording: Recording; startAt: number; markMs: number; ranMs?: number }

/**
 * Replays the open script while capturing, in parts when it is held, and joins them into `capture`; its times come
 * back on the video's clock, `cutMs` into the capture, with the gaps where later parts start.
 */
async function replay(session: Session, { capture, viewport, scriptsDir, dir, brand, report, holds, unattended }: { capture: string;
  viewport: [number, number]; scriptsDir: string; dir: string; brand: Brand; report: Report; holds?: Holds; unattended: boolean }) {
  const events: ComposerEvent[] = [];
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
    return log(...added);
  };
  // The script's clock runs across the parts, and stands still between them.
  const parts: Part[] = [];
  const clock = { now: () => { const part = parts.at(-1)!; return part.startAt + part.recording.now(); } };
  /** Starts a part; the part's video starts once `ready` resolves. */
  const startPart = async (startAt: number, leadMs: number): Promise<{ ready: Promise<unknown> }> => {
    const file = join(dirname(capture), `capture-${parts.length + 1}.mp4`);
    const recording = await startRecording(file, screenFor(viewport));
    const until = (ms: number) => sleep(Math.max(0, ms - recording.now()));
    await until(MARK_AT_MS);
    const markMs = recording.now();
    parts.push({ file, recording, startAt, markMs });
    await session.showMarker(MARK_RGB);
    await until(markMs + MARK_HOLD_MS);
    await session.hideMarker();
    await until(SCRIPT_AT_MS);
    return { ready: until(CUT_MS + leadMs) };
  };
  const stopPart = async () => {
    const part = parts.at(-1)!;
    if (part.ranMs === undefined) part.ranMs = await part.recording.stop();
  };
  // The script starts once the marker is gone, and its first action waits for the video's start: what it does before,
  // such as redacting, is done by the video's first frame (GH-225 decision 002).
  const { ready } = await startPart(0, LEAD_IN_MS);
  const around: Around = {
    pause: stopPart,
    resume: async () => { const last = parts.at(-1)!; await (await startPart(last.startAt + last.ranMs!, 0)).ready; },
  };
  const timer = stepTimer({ clock, idle: () => session.idle(), opened: ({ startMs, ...step }) =>
    // On the video's clock as near as it is known before the marker is found: the video starts about CUT_MS in (GH-139 decision 001).
    report({ type: "step", ...step, t: Math.max(0, startMs - CUT_MS) }),
    gate: holds && ((index) => holds.before(index, around)), ready });
  try {
    await session.run(stageOf({ clock, events, timer, scriptsDir, dir, brand, holds, around, unattended }));
    // A zoom the script never zoomed out of eases out as the script ends (story decision 011).
    const lastZoom = events.findLast((e) => e.type === "zoom");
    if (lastZoom?.type === "zoom" && lastZoom.zoom === "in") {
      events.push(zoomOutEvent(clock.now(), zoomOutSettings()));
    }
    await timer.finish();
    await sleep(TAIL_MS);
  } finally {
    await stopPart();
  }
  const frameMs = 1000 / FPS;
  let before = 0;
  // The video starts at CUT_MS, or at the first sound or effect the script logged before it (GH-225 decision 002).
  const videoAt = Math.min(CUT_MS, ...events.map(({ t }) => t));
  const measured = parts.map((part, i) => {
    const captureMs = durationMs(part.file);
    if (captureMs < part.ranMs! * (1 - MAX_SHORTFALL)) {
      const behind = Math.round((1 - captureMs / part.ranMs!) * 100);
      throw new Error(`the screen capture fell ${behind} % behind real time (${captureMs} ms of video for ` +
        `${Math.round(part.ranMs!)} ms recorded), so its timing can't be trusted. The machine is too busy: close other ` +
        "apps or containers and compose again, or compose on a machine with more CPU.");
    }
    const markFrameMs = firstFrameOfColour(part.file, MARK_RGB, CUT_MS);
    if (markFrameMs === undefined || markFrameMs < part.markMs) throw new Error("the timing marker isn't in the capture");
    // Each part starts on the capture frame at or before its start in on-screen time: the first at `videoAt`, the others
    // at CUT_MS.
    const cutMs = markFrameMs + Math.floor(((i === 0 ? videoAt : CUT_MS) - part.markMs) / frameMs) * frameMs;
    const at = before;
    before += videoFrames(part.file) * frameMs;
    return { ...part, at, cutMs, delay: markFrameMs - part.markMs };
  });
  if (measured.length === 1) renameSync(measured[0].file, capture);
  else {
    joinCaptures(measured.map(({ file }) => file), capture, join(dirname(capture), "parts.txt"));
    for (const { file } of measured) rmSync(file);
    rmSync(join(dirname(capture), "parts.txt"));
  }
  // Times move from the script's clock to the video's: the joined capture's, from the first part's cut.
  const { cutMs } = measured[0];
  const toVideo = (t: number) => {
    const part = measured.findLast(({ startAt }) => t >= startAt) ?? measured[0];
    return part.at + (t - part.startAt) + part.delay - cutMs;
  };
  for (const s of timer.steps) {
    s.startMs = Math.round(toVideo(s.startMs));
    s.actionEndMs = Math.round(toVideo(s.actionEndMs));
    s.endMs = Math.round(toVideo(s.endMs));
  }
  for (const e of events) e.t = toVideo(e.t);
  // Each later part's start, up to its cut, is left out of the video.
  const gaps = measured.slice(1).map(({ at, cutMs: partCut }) => ({ t: at - cutMs, durationMs: partCut }));
  return { steps: timer.steps, events, cutMs, gaps };
}
