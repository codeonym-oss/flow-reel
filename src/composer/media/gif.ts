// A GIF of a reel for a pull request (GH-187 decision 001): a palette made from the video, 10 frames a second, 800 px
// wide, and narrower until it is no more than a GitHub comment takes.
import { execFile } from "node:child_process";
import { rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";
import { GIF_FILE } from "../schema/files.ts";

export const GIF_LIMIT = 10 * 1024 * 1024;
export const GIF_WIDTHS = [800, 640, 480] as const;
export const GIF_FPS = 10;

const run = promisify(execFile);

/** Writes `reel.gif` into `out`, made from `video`; throws when even the narrowest is over the limit. */
export async function makeGif(video: string, out: string, made: (width: number, bytes: number) => void = () => {}): Promise<void> {
  const file = join(out, GIF_FILE);
  for (const width of GIF_WIDTHS) {
    try {
      await run("ffmpeg", ["-hide_banner", "-nostdin", "-y", "-v", "error", "-i", video, "-vf",
        `fps=${GIF_FPS},scale=${width}:-2:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
        "-loop", "0", file], { maxBuffer: 16 * 1024 * 1024 });
    } catch (error) { throw new Error(`making the GIF failed: ${(error as { stderr?: string }).stderr || (error as Error).message}`); }
    const { size } = statSync(file);
    made(width, size);
    if (size <= GIF_LIMIT) return;
  }
  rmSync(file, { force: true });
  throw new Error(`the reel is too long for a GIF of ${GIF_LIMIT / 1024 / 1024} MB, even ${GIF_WIDTHS.at(-1)} px wide: share its MP4`);
}
