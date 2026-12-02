// A vertical or square reel (GH-294): the reel's video cropped to 9:16 or 1:1 along its focus track (GH-293), eased so
// the crop doesn't jitter, scaled for phones and feeds, with the captions burned in, since feeds play muted.
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { type Focus, validateFocus } from "../focus.ts";
import { FOCUS_FILE, reframedFile } from "../schema/files.ts";

export const SHAPES = {
  vertical: { aspect: 9 / 16, size: [1080, 1920] },
  square: { aspect: 1, size: [1080, 1080] },
} as const;
export type Shape = keyof typeof SHAPES;

/** The crop follows the focus only once it leaves the middle of the crop, this share of its width either side. */
const CALM = 0.2;
/** How fast the crop catches up: it covers about 63% of the way in this many milliseconds. */
const EASE_MS = 300;

/**
 * The crop's width and its left edge for each frame: the video's full height, the shape's width, centred on the focus
 * as it eases along. Over a card, or with no focus track, the crop sits in the middle.
 */
export function cropPath(focus: Focus | undefined, size: readonly [number, number], shape: Shape, fps: number, frames: number) {
  const [width, height] = size;
  const crop = Math.min(width, 2 * Math.round(height * SHAPES[shape].aspect / 2));
  const middle = width / 2;
  const scale = focus ? width / focus.size[0] : 1;
  const k = 1 - Math.exp(-1000 / fps / EASE_MS);
  // It starts where the focus starts, with no ease in.
  const first = focus?.points[0];
  let at = first ? first[0] * scale : middle;
  let goal = at;
  const xs: number[] = [];
  for (let n = 0; n < frames; n++) {
    const sample = focus && Math.min(focus.points.length - 1, Math.floor(n * 1000 / fps / focus.everyMs));
    const point = focus?.points[sample!];
    const held = focus?.held[sample!];
    const wanted = point ? point[0] * scale : middle;
    // An element the camera holds on is kept whole when it fits, and from its start when it doesn't (GH-310).
    if (point && held) goal = held[2] * scale <= crop ? (held[0] + held[2] / 2) * scale : held[0] * scale + crop / 2;
    else if (!point || Math.abs(wanted - goal) > crop * CALM) goal = wanted;
    at += (goal - at) * k;
    xs.push(Math.round(Math.min(width - crop, Math.max(0, at - crop / 2))));
  }
  return { width: crop, height, xs };
}

/** Where the reel shows a card, in seconds: the focus track's runs of null. A card is fitted whole, not cropped. */
export function cardSpans(focus: Focus | undefined): [start: number, end: number][] {
  const spans: [number, number][] = [];
  focus?.points.forEach((point, i) => {
    if (point !== null) return;
    const last = spans.at(-1);
    if (last && last[1] === i * focus.everyMs) last[1] += focus.everyMs;
    else spans.push([i * focus.everyMs, (i + 1) * focus.everyMs]);
  });
  return spans.map(([a, b]) => [a / 1000, b / 1000]);
}

/** ffmpeg's sendcmd lines that move the crop: one for each frame where its left edge changes. */
export function cropCommands(xs: readonly number[], fps: number): string {
  return xs.flatMap((x, n) => n > 0 && x === xs[n - 1] ? [] : [`${(n / fps).toFixed(4)} crop x ${x};`]).join("\n") + "\n";
}

const run = promisify(execFile);
const probe = async (video: string) => {
  const { stdout } = await run("ffprobe", ["-v", "error", "-select_streams", "v:0", "-count_packets", "-show_entries",
    "stream=width,height,r_frame_rate,nb_read_packets", "-of", "json", video]);
  const [s] = JSON.parse(stdout).streams as { width: number; height: number; r_frame_rate: string; nb_read_packets: string }[];
  const [num, den] = s.r_frame_rate.split("/").map(Number);
  return { size: [s.width, s.height] as [number, number], fps: num / (den || 1), frames: Number(s.nb_read_packets) };
};

/** Libass's caption style: Noto Sans bold on a dark box, low in the picture, sized for the shape. */
const style = (shape: Shape) => ["FontName=Noto Sans", "Bold=1", `FontSize=${shape === "vertical" ? 9 : 11}`, "PrimaryColour=&H00FFFFFF",
  "BorderStyle=3", "Outline=4", "Shadow=0", "OutlineColour=&H66000000", "BackColour=&H66000000", "Alignment=2",
  `MarginV=${shape === "vertical" ? 48 : 22}`, "MarginL=16", "MarginR=16"].join(",");

/**
 * Writes `reel.<shape>.mp4` into `out`, from the reel in `reel`: its video, its focus track when it has one, and its
 * captions when it has any. `fonts` is the folder holding Noto Sans.
 */
export async function reframe(reel: string, out: string, shape: Shape, fonts: string): Promise<{ followed: boolean }> {
  const video = join(reel, "video.mp4");
  const { size, fps, frames } = await probe(video);
  let focus: Focus | undefined;
  if (existsSync(join(reel, FOCUS_FILE))) {
    const read: unknown = JSON.parse(readFileSync(join(reel, FOCUS_FILE), "utf8"));
    const errors = validateFocus(read);
    if (errors.length) throw new Error(`${FOCUS_FILE}: ${errors.join("; ")}`);
    focus = read as Focus;
  }
  const path = cropPath(focus, size, shape, fps, frames);
  const commands = join(out, "crop.cmd");
  writeFileSync(commands, cropCommands(path.xs, fps));
  const [w, h] = SHAPES[shape].size;
  const captions = join(reel, "captions.srt");
  const said = existsSync(captions) && readFileSync(captions, "utf8").trim() !== "";
  const cropped = `sendcmd=f='${commands}',crop=w=${path.width}:h=${path.height}:x=${path.xs[0] ?? 0}:y=0,scale=${w}:${h}:flags=lanczos,setsar=1`;
  const spans = cardSpans(focus);
  // Over a card, the whole card, fitted across, on a blurred and darkened copy of itself.
  const graph = spans.length
    ? [`[0:v]split=3[a][b][c]`, `[a]${cropped}[cropped]`,
      `[b]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=24:2,eq=brightness=-0.12,setsar=1[blur]`,
      `[c]scale=${w}:-2:flags=lanczos,setsar=1[fit]`, `[blur][fit]overlay=(W-w)/2:(H-h)/2[fitted]`,
      `[cropped][fitted]overlay=enable='${spans.map(([a, b]) => `between(t,${a.toFixed(3)},${(b - 0.001).toFixed(3)})`).join("+")}'[framed]`]
    : [`[0:v]${cropped}[framed]`];
  graph.push(said ? `[framed]subtitles=filename='${captions}':fontsdir='${fonts}':force_style='${style(shape)}'[v]` : `[framed]null[v]`);
  try {
    await run("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-v", "error", "-i", video, "-filter_complex", graph.join(";"),
      "-map", "[v]", "-map", "0:a?", "-c:a", "copy", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p",
      "-movflags", "+faststart", join(out, reframedFile(shape))], { maxBuffer: 16 * 1024 * 1024 });
  } catch (error) { throw new Error(`making the ${shape} reel failed: ${(error as { stderr?: string }).stderr || (error as Error).message}`); }
  return { followed: !!focus };
}
