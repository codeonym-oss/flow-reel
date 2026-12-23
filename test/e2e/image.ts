import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { type ImageName, buildArgs, imageFor } from "../../src/host/engine.ts";

const CANDIDATES = { composer: "FLOW_REEL_TEST_IMAGE", voice: "FLOW_REEL_TEST_IMAGE_VOICE" } as const;

/**
 * An image a test needs: the composer, or the voice server (GH-197 decision 003). Supplied images are authoritative: never rebuild a registry
 * artifact under test, nor build one beside it.
 */
export function prepareImage(target: ImageName): string {
  const { version } = JSON.parse(readFileSync("package.json", "utf8"));
  const image = imageFor(version, target);
  const candidate = process.env[CANDIDATES[target]];
  const docker = (...args: string[]) => execFileSync("docker", args, { stdio: "inherit" });
  if (candidate) {
    if (candidate.includes("@sha256:")) docker("pull", candidate);
    docker("image", "inspect", candidate, "--format", "{{.Id}} {{.Architecture}} {{.Size}}");
    if (candidate !== image) docker("tag", candidate, image);
  } else if (Object.values(CANDIDATES).some((name) => process.env[name])) {
    throw new Error(`${CANDIDATES[target]} must name the ${target} image, since another image under test is supplied`);
  } else {
    docker("build", "-q", ...buildArgs(target, image).slice(1));
  }
  return image;
}

/** The capture an MP4 stands for: a folder with a picture for each of its frames. */
export function captureOf(video: string): string {
  const dir = `${video}.frames`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-q:v", "1", "-start_number", "0", join(dir, "%d.jpg")]);
  return dir;
}

type Timeline = import("../../src/composer/timeline.ts").Timeline;
type Render = Omit<Parameters<typeof import("../../src/composer/media/render.ts").renderTimeline>[0], "frames" | "projector" | "cardFiles"> & {
  /** An MP4 standing for the capture. */
  capture: string;
  /** MP4s standing for drawn cards, by their id. */
  clips?: Record<string, string>;
  cardFiles?: Record<string, string[]>;
};

/** Renders with the composer's own projector, whose browser and ffmpeg are the image's: these tests run in it. */
export async function renderVideo({ capture, clips = {}, cardFiles, ...options }: Render): Promise<void> {
  const { renderTimeline } = await import("../../src/composer/media/render.ts");
  const { captureFrames } = await import("../../src/composer/media/capture-frames.ts");
  const { chromiumProjector } = await import("../../src/adapters/chromium/projector.ts");
  const files = cardFiles ?? Object.fromEntries(Object.entries(clips).map(([id, clip]) => {
    const dir = captureOf(clip);
    return [id, readdirSync(dir).map((_, i) => join(dir, `${i}.jpg`))];
  }));
  await renderTimeline({ ...options, frames: captureFrames(captureOf(capture)), projector: chromiumProjector, cardFiles: files });
}

/** The files showing each card's frames, drawn by the composer's own renderer (GH-76 decision 003). */
export async function drawCards(jobs: readonly import("../../src/composer/cards/job.ts").CardJob[],
  { capture, ...options }: Omit<import("../../src/composer/media/cards.ts").CardRenderOptions, "painter" | "sourceFile"> & { capture: string }): Promise<Record<string, string[]>> {
  const { renderCards } = await import("../../src/composer/media/cards.ts");
  const { captureFrames } = await import("../../src/composer/media/capture-frames.ts");
  const { chromiumPainter } = await import("../../src/adapters/chromium/painter.ts");
  return renderCards(jobs, { ...options, sourceFile: captureFrames(captureOf(capture)).file, painter: chromiumPainter });
}

/** Each card as it plays in a video, transitions included: a lossless 640×360 clip of its frames. */
export async function renderCardClips(jobs: readonly import("../../src/composer/cards/job.ts").CardJob[],
  options: Parameters<typeof drawCards>[1]): Promise<Record<string, string>> {
  const drawn = await drawCards(jobs, options);
  const { fps, viewport, work, capture } = options;
  const clips: Record<string, string> = {};
  for (const job of jobs) {
    const video = join(work, `${job.id}.mp4`);
    const at = { frame: job.frame, frames: job.frames };
    // The video starts at the card, and ends with one frame of the app.
    const timeline: Timeline = { fps, sourceFrames: job.frame + 1, cutFrames: job.frame, frames: job.frame + job.frames + 1, stretches: [], skips: [], steps: [],
      insertions: [{ ...at, card: { id: job.id } }], cards: [{ id: job.id, ...at, startMs: 0, endMs: job.frames * 1000 / fps }] };
    await renderVideo({ capture, video, voice: join(work, `${job.id}.wav`), audioDir: work, viewport, timeline, cards: [job], cardFiles: drawn, sound: false });
    clips[job.id] = join(work, `${job.id}.mkv`);
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-frames:v", String(job.frames), "-vf", "scale=640:360:flags=lanczos", "-c:v", "ffv1", clips[job.id]]);
  }
  return clips;
}
