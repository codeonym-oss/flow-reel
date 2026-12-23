import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { promisify } from "node:util";
import type { Timeline } from "../timeline.ts";
import type { ComposerEvent } from "../schema/events.ts";
import { assembleSfx, type Music } from "./sound-mix.ts";
import { videoFrames } from "./video.ts";
import type { CardJob } from "../cards/job.ts";
import { SCALE } from "../capture.ts";
import { focusTrack } from "../focus.ts";
import { planPicture } from "../picture.ts";
import type { Projector } from "../ports.ts";
import type { CaptureFrames } from "./capture-frames.ts";
import type { DrawnOverlay } from "./overlays.ts";

const execute = promisify(execFile);
const ffmpeg = async (args: string[]) => { await execute("ffmpeg", ["-hide_banner", "-nostdin", "-y", ...args], { maxBuffer: 4 << 20 }); };

function audioDurationMs(file: string): number {
  const result = execFileSync("ffprobe", ["-v", "error", "-select_streams", "a:0", "-show_entries",
    "stream=sample_rate,duration_ts,time_base", "-of", "json", file], { encoding: "utf8" });
  const { streams: [audio] } = JSON.parse(result);
  const [numerator, denominator] = String(audio?.time_base).split("/").map(Number);
  const ms = Number(audio?.duration_ts) * numerator / denominator * 1000;
  if (Number(audio?.sample_rate) !== 48000 || !Number.isFinite(ms)) throw new Error(`invalid voice duration in ${file}`);
  return ms;
}

interface Loudness { integrated: number; peak: number }

/** How loud a file is, in LUFS, and its true peak, in dBTP; both are -Infinity for silence. */
export async function measureLoudness(file: string, requireSignal = true): Promise<Loudness> {
  const { stderr } = await execute("ffmpeg", ["-hide_banner", "-nostdin", "-i", file, "-vn", "-af", "ebur128=peak=true:framelog=quiet", "-f", "null", "-"],
    { maxBuffer: 4 << 20 }).catch((error: Error) => { throw new Error(`measuring audio failed: ${error.message}`); });
  const figure = (pattern: RegExp) => {
    const text = stderr.match(pattern)?.[1];
    if (text === undefined) throw new Error("audio loudness measurement is missing");
    return text === "-inf" ? -Infinity : Number(text);
  };
  const integrated = figure(/I:\s+(-?[\d.]+|-inf) LUFS/), peak = figure(/Peak:\s+(-?[\d.]+|-inf) dBFS/);
  // The meter's gate is at -70 LUFS: nothing at all was heard above it.
  const measured = { integrated: integrated <= -70 ? -Infinity : integrated, peak };
  if (requireSignal && !(Number.isFinite(measured.integrated) && Number.isFinite(peak))) throw new Error("voice has no measurable audio signal");
  return measured;
}

async function assembleVoice(voice: string, audioDir: string, timeline: Timeline): Promise<boolean> {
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
  await ffmpeg(["-v", "error", ...inputs, "-filter_complex", placed.join(";"), "-map", "[bus]", "-c:a", "pcm_f32le", bus]);
  await normalizeAudio(bus, voice, samples);
  if (Math.abs(audioDurationMs(voice) - samples / 48) > 1 / 48) throw new Error("normalized voice duration disagrees with timeline");
  return true;
}

// A linear gain to -16 LUFS. Where it would lift peaks over the ceiling, a limiter, run at 192 kHz to catch the
// peaks between samples, holds them at -2.5 dBFS; that moves the loudness a little, so the gain is corrected until
// the result lands (GH-241). The decoded delivery is measured again after encoding. A cut of more than 3 dB is said.
async function normalizeAudio(bus: string, voice: string, samples: number): Promise<void> {
  const measured = await measureLoudness(bus);
  let gain = -16 - measured.integrated;
  for (let pass = 1; ; pass++) {
    await ffmpeg(["-v", "error", "-i", bus, "-af", `volume=${gain.toFixed(2)}dB,aresample=192000,` +
      `alimiter=limit=0.75:level=false:attack=1:release=50,aresample=48000,apad=whole_len=${samples},atrim=end_sample=${samples}`,
      "-ar", "48000", "-ac", "2", "-c:a", "pcm_s24le", voice]);
    const result = await measureLoudness(voice);
    const off = -16 - result.integrated;
    if (Math.abs(off) <= 0.1 || pass === 4) {
      const cut = measured.peak + gain - result.peak;
      if (cut > 3) console.warn(`flow-reel: the loudest moments were held down ${cut.toFixed(1)} dB so the speech reaches -16 LUFS; a sharp sound may be quieter than designed`);
      return;
    }
    gain += off;
  }
}

interface RenderOptions {
  frames: CaptureFrames;
  video: string;
  voice: string;
  audioDir: string;
  viewport: [number, number];
  timeline: Timeline;
  projector: Projector;
  /** The cards, and the file showing each frame of each, by its id. */
  cards?: readonly CardJob[];
  cardFiles?: Readonly<Record<string, readonly string[]>>;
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

/** Mixes the sound, draws the picture and puts them together. */
export async function renderTimeline({ frames, video, voice, audioDir, viewport, timeline, projector, cards = [], cardFiles = {}, overlays = [], events = [], sound = true, autoZoom = true, music, focus }: RenderOptions): Promise<void> {
  const { fps } = timeline;
  const length = timeline.frames - timeline.cutFrames;
  const mixSound = async () => {
    const hasVoice = await assembleVoice(voice, audioDir, timeline);
    const effects = assembleSfx(events, timeline, hasVoice ? voice : undefined, dirname(voice), sound, music);
    if (!hasVoice || !effects) return { hasVoice, audio: hasVoice ? voice : effects };
    const audio = join(dirname(voice), "mix.wav");
    await normalizeAudio(effects, audio, Math.round(length * 48000 / fps));
    return { hasVoice, audio };
  };
  const source: [number, number] = [viewport[0] * SCALE, viewport[1] * SCALE];
  const pictures = planPicture(events, { viewport, source, timeline, autoZoom, cards, overlays });
  if (pictures.length !== length) throw new Error("the picture's frame count disagrees with timeline");
  if (focus) {
    const camera = { viewport, source, fps, frames: length, autoZoom, stretches: timeline.stretches,
      cardSpans: timeline.cards.map(({ startMs, endMs }) => ({ startMs, endMs })) };
    writeFileSync(focus, `${JSON.stringify(focusTrack(events, camera))}\n`);
  }
  const work = `${video}.runs`;
  rmSync(work, { recursive: true, force: true });
  mkdirSync(work);
  // The sound needs one processor and the picture leaves it one: neither waits for the other.
  const [{ hasVoice, audio }, runs] = await Promise.all([mixSound(), projector.project({ pictures, viewport, fps, work, sourceFile: frames.file,
    cardFile(id, at) {
      const file = cardFiles[id]?.[at];
      if (!file) throw new Error(`card ${id} wasn't rendered`);
      return file;
    },
    overlayFile: (index, frame) => overlays[index].files[frame] })]);
  const list = join(work, "runs.txt");
  writeFileSync(list, runs.map((file) => `file '${file.replaceAll("'", "'\\''")}'\n`).join(""));
  await ffmpeg(["-v", "error", "-f", "concat", "-safe", "0", "-i", list, ...(audio ? ["-i", audio] : []), "-map", "0:v:0", "-c:v", "copy",
    ...(audio ? ["-map", "1:a:0", "-c:a", "aac", "-profile:a", "aac_low", "-ar", "48000", "-ac", "2", "-b:a", "192k"] : []),
    "-movflags", "+faststart", video]);
  rmSync(work, { recursive: true });
  if (audio) {
    const expectedMs = length * 1000 / fps;
    if (Math.abs(audioDurationMs(video) - expectedMs) > 1000 / fps) {
      throw new Error("delivered voice duration disagrees with timeline");
    }
    // A tail-trimmed, SFX-only cue may be below R128's measurement gate. It still needs a peak check.
    const m = await measureLoudness(video, hasVoice);
    if ((hasVoice && Math.abs(m.integrated + 16) > 1) || m.peak > -1.4) {
      throw new Error(`delivered voice misses loudness target: ${m.integrated} LUFS, ${m.peak} dBTP`);
    }
  }
  if (videoFrames(video) !== length) throw new Error("delivery frame count disagrees with timeline");
}
