import { execFileSync, spawnSync } from "node:child_process";
import { rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Timeline } from "../timeline.ts";
import type { ComposerEvent } from "../schema/events.ts";
import { assembleSfx, type Music } from "./sound-mix.ts";
import { videoFrames } from "./recording.ts";
import { polishFilters } from "./polish-render.ts";
import { focusTrack } from "../focus.ts";
import type { DrawnOverlay } from "./overlays.ts";

function ffmpeg(args: string[]): string {
  return execFileSync("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], {
    encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 4 << 20,
  });
}

function audioDurationMs(file: string): number {
  const result = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries",
    "stream=sample_rate,duration_ts,time_base", "-of", "json", file], { encoding: "utf8" });
  const { streams: [audio] } = JSON.parse(result);
  const [numerator, denominator] = String(audio?.time_base).split("/").map(Number);
  const ms = Number(audio?.duration_ts) * numerator / denominator * 1000;
  if (Number(audio?.sample_rate) !== 48000 || !Number.isFinite(ms)) throw new Error(`invalid voice duration in ${file}`);
  return ms;
}

interface Loudness {
  input_i: string; input_tp: string; input_lra: string; input_thresh: string; target_offset: string;
}

export function measureLoudness(file: string, requireSignal = true): Loudness {
  const r = spawnSync("ffmpeg", ["-hide_banner", "-nostdin", "-i", file, "-vn", "-af",
    "loudnorm=I=-16:LRA=11:TP=-2:print_format=json", "-f", "null", "-"], { encoding: "utf8", maxBuffer: 4 << 20 });
  if (r.error || r.status !== 0) throw new Error(`measuring audio failed: ${r.error?.message ?? r.stderr}`);
  const json = r.stderr.match(/\{[^{}]*"input_i"[^{}]*\}/)?.[0];
  if (!json) throw new Error("audio loudness measurement is missing");
  const measured = JSON.parse(json) as Loudness;
  if (![measured.input_i, measured.input_tp, measured.input_lra, measured.input_thresh, measured.target_offset]
    .every((v) => Number.isFinite(Number(v))) && requireSignal) throw new Error("voice has no measurable audio signal");
  if (!Number.isFinite(Number(measured.input_tp)) && measured.input_tp !== "-inf") throw new Error("invalid audio peak measurement");
  return measured;
}

function assembleVoice(voice: string, audioDir: string, timeline: Timeline): boolean {
  const clips = timeline.steps.filter((s) => s.audio);
  if (!clips.length) {
    rmSync(voice, { force: true });
    rmSync(voice + ".bus.wav", { force: true });
    return false;
  }
  const samples = Math.round((timeline.frames - timeline.cutFrames) * 48000 / timeline.fps);
  const inputs = clips.flatMap((s) => ["-i", join(audioDir, s.audio!.file)]);
  const placed = clips.map((s, i) => `[${i}:a]aresample=48000,aformat=channel_layouts=stereo,` +
    `adelay=${Math.round(s.startMs * 48)}S:all=1[a${i}]`);
  placed.push(`${clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${clips.length}:normalize=0,` +
    `apad=whole_len=${samples},atrim=end_sample=${samples}[bus]`);
  const bus = `${voice}.bus.wav`;
  ffmpeg(["-v", "error", ...inputs, "-filter_complex", placed.join(";"), "-map", "[bus]", "-c:a", "pcm_f32le", bus]);
  normalizeAudio(bus, voice, samples);
  if (Math.abs(audioDurationMs(voice) - samples / 48) > 1 / 48) throw new Error("normalized voice duration disagrees with timeline");
  return true;
}

// A linear gain to -16 LUFS. Where it would lift peaks over the ceiling, a limiter, run at 192 kHz to catch the
// peaks between samples, holds them at -2.5 dBFS; that moves the loudness a little, so the gain is corrected until
// the result lands (GH-241). The decoded delivery is measured again after encoding. A cut of more than 3 dB is said.
function normalizeAudio(bus: string, voice: string, samples: number): void {
  const measured = measureLoudness(bus);
  let gain = -16 - Number(measured.input_i);
  for (let pass = 1; ; pass++) {
    ffmpeg(["-v", "error", "-i", bus, "-af", `volume=${gain.toFixed(2)}dB,aresample=192000,` +
      `alimiter=limit=0.75:level=false:attack=1:release=50,aresample=48000,apad=whole_len=${samples},atrim=end_sample=${samples}`,
      "-ar", "48000", "-ac", "2", "-c:a", "pcm_s24le", voice]);
    const result = measureLoudness(voice);
    const off = -16 - Number(result.input_i);
    if (Math.abs(off) <= 0.1 || pass === 4) {
      const cut = Number(measured.input_tp) + gain - Number(result.input_tp);
      if (cut > 3) console.warn(`flow-reel: the loudest moments were held down ${cut.toFixed(1)} dB so the speech reaches -16 LUFS; a sharp sound may be quieter than designed`);
      return;
    }
    gain += off;
  }
}

/**
 * The filters that make the capture (input 0) into the timeline's frames, labelled [master]: spans of the capture,
 * cloned frames (GH-32 decision 003) and cards, each from its rendered clip (GH-76 decision 003), the extra inputs
 * being numbered from `firstInput` on. Without insertions, stretches or skips it is the capture itself.
 *
 * Each span reads the capture as an input of its own, seeked half a frame before its first frame (the capture is a
 * constant 30 fps from 0), and every input here decodes on one thread: they are all open at once and play one after
 * another. Spans sharing input 0 made ffmpeg hold every decoded frame for the spans still waiting their turn, which
 * ran a long, large recording out of memory.
 */
function masterFilters(timeline: Timeline, capture: string, clips: Readonly<Record<string, string>>, firstInput: number,
  [width, height]: [number, number]): { inputs: string[]; count: number; filters: string } {
  if (!timeline.insertions.length && !timeline.stretches.length && !timeline.skips.length) return { inputs: [], count: 0, filters: "[0:v]null[master]" };
  const inputs: string[] = [];
  const filters: string[] = [];
  const labels: string[] = [];
  let from = 0;
  let count = 0;
  const input = (file: string, startFrame = 0) => {
    if (startFrame) inputs.push("-ss", ((startFrame - 0.5) / timeline.fps).toFixed(6));
    inputs.push("-threads", "1", "-i", file);
    return firstInput + count++;
  };
  const span = (to: number, clone: number) => {
    if (to === from) return;
    const label = `s${labels.length}`;
    filters.push(`[${input(capture, from)}:v]trim=end_frame=${to - from},setpts=PTS-STARTPTS,setsar=1` +
      `${clone ? `,tpad=stop_mode=clone:stop=${clone}` : ""}[${label}]`);
    labels.push(`[${label}]`);
    from = to;
  };
  // Insertions, stretches and skips in source order; at one frame, insertions play first (they never overlap a
  // stretch or a skip).
  const skipped = timeline.skips.map((s) => ({ ...s, skip: true as const }));
  const later = (x: object) => Number("kept" in x || "skip" in x);
  const cuts = [...timeline.insertions, ...timeline.stretches, ...skipped].sort((a, b) => a.frame - b.frame || later(a) - later(b));
  for (const insertion of cuts) {
    if ("skip" in insertion) {
      span(insertion.frame, 0);
      from = insertion.frame + insertion.frames;
      continue;
    }
    if ("kept" in insertion) {
      span(insertion.frame, 0);
      const to = insertion.frame + insertion.frames;
      const label = `s${labels.length}`;
      // Output frame i is source frame floor(i × f): frame n is kept when ceil(n/f) < (n+1)/f (GH-61 decision 008).
      const f = insertion.factor;
      filters.push(`[${input(capture, from)}:v]trim=end_frame=${to - from},setpts=PTS-STARTPTS,setsar=1,` +
        `select='lt(ceil(n/${f}),(n+1)/${f})'[${label}]`);
      labels.push(`[${label}]`);
      from = to;
      continue;
    }
    if (insertion.card) {
      span(insertion.frame, 0);
      const clip = clips[insertion.card.id];
      if (!clip) throw new Error(`card ${insertion.card.id} wasn't rendered`);
      const label = `s${labels.length}`;
      filters.push(`[${input(clip)}:v]scale=${width}:${height},setsar=1,format=yuv420p,trim=end_frame=${insertion.frames},setpts=PTS-STARTPTS[${label}]`);
      labels.push(`[${label}]`);
      continue;
    }
    span(insertion.frame, insertion.frames);
  }
  span(timeline.sourceFrames, 0);
  filters.push(`${labels.join("")}concat=n=${labels.length}:v=1:a=0,setpts=N/(${timeline.fps}*TB)[master]`);
  return { inputs, count, filters: filters.join(";") };
}

interface RenderOptions {
  capture: string;
  video: string;
  voice: string;
  audioDir: string;
  viewport: [number, number];
  timeline: Timeline;
  /** Each card's rendered clip, by its id in the timeline. */
  clips?: Readonly<Record<string, string>>;
  /** The drawn overlays (GH-76 decision 007). */
  overlays?: readonly DrawnOverlay[];
  events?: readonly ComposerEvent[];
  sound?: boolean;
  /** False when the script turned automatic zoom off. */
  autoZoom?: boolean;
  /** The music under the reel, its file's full path (GH-266). */
  music?: Music;
  /** Where to write the focus track, the camera's point in the video (GH-293). */
  focus?: string;
}

export function renderTimeline({ capture, video, voice, audioDir, viewport: [width, height], timeline, clips = {}, overlays = [], events = [], sound = true, autoZoom = true, music, focus }: RenderOptions): void {
  const hasVoice = assembleVoice(voice, audioDir, timeline);
  const effects = assembleSfx(events, timeline, hasVoice ? voice : undefined, dirname(voice), sound, music);
  let audio = hasVoice ? voice : effects;
  if (hasVoice && effects) {
    audio = join(dirname(voice), "mix.wav");
    normalizeAudio(effects, audio, Math.round((timeline.frames - timeline.cutFrames) * 48000 / timeline.fps));
  }
  const dimensions = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries",
    "stream=width,height", "-of", "json", capture], { encoding: "utf8" })).streams[0];
  // The timeline's frames go straight into the one delivery encode: no master file in between.
  const master = masterFilters(timeline, capture, clips, audio ? 2 : 1, [dimensions.width, dimensions.height]);
  const camera = { viewport: [width, height] as [number, number], source: [dimensions.width, dimensions.height] as [number, number],
    fps: timeline.fps, frames: timeline.frames - timeline.cutFrames, autoZoom, stretches: timeline.stretches,
    // Nothing is drawn over a card either, and the crop is full (GH-62 decision 003).
    cardSpans: timeline.cards.map(({ startMs, endMs }) => ({ startMs, endMs })) };
  const polish = polishFilters(events, { ...camera, overlays }, video, (audio ? 2 : 1) + master.count);
  if (focus) writeFileSync(focus, `${JSON.stringify(focusTrack(events, camera))}\n`);
  const graph = video + ".filters";
  writeFileSync(graph, `${master.filters};[master]trim=start_frame=${timeline.cutFrames},setpts=PTS-STARTPTS[trimmed];${polish.filters}`);
  // FFmpeg 8+ removed the old script option; the recording image still uses FFmpeg 6.
  const major = Number(execFileSync("ffmpeg", ["-version"], { encoding: "utf8" }).match(/ffmpeg version (\d+)/)?.[1]);
  ffmpeg(["-v", "error", "-i", capture, ...(audio ? ["-i", audio] : []), ...master.inputs, ...polish.inputs,
    major >= 8 ? "-/filter_complex" : "-filter_complex_script", graph, "-map", "[polished]",
    ...(audio ? ["-map", "1:a:0", "-c:a", "aac", "-profile:a", "aac_low", "-ar", "48000", "-ac", "2", "-b:a", "192k"] : []),
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", video]);
  if (audio) {
    const expectedMs = (timeline.frames - timeline.cutFrames) * 1000 / timeline.fps;
    if (Math.abs(audioDurationMs(video) - expectedMs) > 1000 / timeline.fps) {
      throw new Error("delivered voice duration disagrees with timeline");
    }
    // A tail-trimmed, SFX-only cue may be below R128's measurement gate. It still needs a peak check.
    const m = measureLoudness(video, hasVoice);
    if ((hasVoice && Math.abs(Number(m.input_i) + 16) > 1) || Number(m.input_tp) > -1.4) {
      throw new Error(`delivered voice misses loudness target: ${m.input_i} LUFS, ${m.input_tp} dBTP`);
    }
  }
  if (videoFrames(video) !== timeline.frames - timeline.cutFrames) throw new Error("delivery frame count disagrees with timeline");
}
