// The capture: the page's pictures as the browser draws them, each kept once with the moment it appeared. A still screen
// costs nothing, so the computer is left to the app. While the page moves its pictures are the video's size, to keep up;
// once it rests, a sharper one takes their place, for the camera to zoom into.
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import type { Filming } from "../ports.ts";

/** After the sharp picture is taken, how long to wait for the page's own word that it had changed by then. */
const SETTLE_MS = 60;
/** How long the page rests before its sharp picture is taken. */
const REST_MS = 120;
/** A picture seen again within this many is a blink, such as a text cursor's: the screen is still. */
const BLINK = 3;

const hashOf = (jpeg: Buffer) => createHash("sha1").update(jpeg).digest("base64");

interface Shot { frame: number; hash: string }

export interface Film {
  /** What the page shows now, paused or not. */
  latest(): Buffer | undefined;
  /** Milliseconds of film so far; it stands still while paused. */
  now(): number;
  /** Resolves to the frame of this moment, which shows the page's picture from now: nothing drawn before the call shows from there on. */
  fresh(): Promise<number>;
  pause(): void;
  resume(): void;
  /** Stops filming; resolves to the film's length in frames, and those at which the picture changed. */
  stop(): Promise<{ frames: number; changes: number[] }>;
}

/**
 * Films into `dir`, one JPEG for each frame that changed, named by its number. `film` starts the browser's pictures, each
 * with its moment on `performance.now()`'s clock.
 */
export async function startFilm(dir: string, fps: number, film: (shot: (jpeg: Buffer, at: number) => void) => Promise<Filming>): Promise<Film> {
  mkdirSync(dir, { recursive: true });
  const origin = performance.now();
  let paused = 0;
  let pausedAt: number | undefined;
  const now = (at = performance.now()) => Math.max(0, (pausedAt ?? at) - origin - paused);
  const shots: Shot[] = [];
  let latest: Buffer | undefined;
  let rest: ReturnType<typeof setTimeout> | undefined;
  let sharpening: Promise<void> | undefined;
  // The sharp pictures of what the screen last blinked between, by the filmed picture's hash.
  const sharp = new Map<string, Buffer>();
  let stopped = false;
  // Pictures drawn before this are late, and dropped.
  let since = -Infinity;
  let filming!: Filming;

  const keep = (jpeg: Buffer, frame: number, hash: string) => {
    writeFileSync(join(dir, `${frame}.jpg`), jpeg);
    // Two pictures in one frame: the later one shows.
    if (shots.at(-1)?.frame === frame) shots.pop();
    shots.push({ frame, hash });
  };
  const frameAt = (ms: number) => shots.length ? Math.max(shots.at(-1)!.frame, Math.ceil(ms * fps / 1000 - 1e-9)) : 0;
  const shot = (jpeg: Buffer, at: number) => {
    if (stopped || at < since) return;
    latest = jpeg;
    if (pausedAt !== undefined) return;
    const hash = hashOf(jpeg);
    if (shots.at(-1)?.hash === hash) return;
    keep(jpeg, frameAt(now(at)), hash);
    clearTimeout(rest);
    rest = setTimeout(sharpen, REST_MS);
  };
  // The sharp picture replaces the one it was taken of, unless the page moved on meanwhile.
  const sharpen = () => {
    const of = shots.at(-1);
    if (!of || pausedAt !== undefined || stopped) return;
    const put = (jpeg: Buffer) => writeFileSync(join(dir, `${of.frame}.jpg`), jpeg);
    const known = sharp.get(of.hash);
    if (known) return put(known);
    sharpening = filming.still().then(async (jpeg) => {
      await sleep(SETTLE_MS);
      if (shots.at(-1) !== of) return;
      put(jpeg);
      sharp.set(of.hash, jpeg);
      if (sharp.size > BLINK) sharp.delete(sharp.keys().next().value!);
    }).catch(() => {}); // a page that closed meanwhile keeps its filmed picture
  };
  filming = await film(shot);
  return {
    latest: () => latest,
    now: () => now(),
    async fresh() {
      // The browser may still be drawing the page as it was before the call: a first still comes after all of that.
      await filming.still();
      since = performance.now();
      const frame = Math.max(Math.ceil(now() * fps / 1000), (shots.at(-1)?.frame ?? -1) + 1);
      const jpeg = await filming.still();
      // Pictures filmed meanwhile were drawn after the call too, and follow it.
      const next = shots.findIndex((s) => s.frame >= frame);
      if (next < 0) {
        latest = jpeg;
        keep(jpeg, frame, hashOf(jpeg));
      } else if (shots[next].frame > frame) {
        writeFileSync(join(dir, `${frame}.jpg`), jpeg);
        shots.splice(next, 0, { frame, hash: hashOf(jpeg) });
      }
      return frame;
    },
    pause() { pausedAt ??= performance.now(); },
    resume() {
      if (pausedAt === undefined) return;
      paused += performance.now() - pausedAt;
      pausedAt = undefined;
      // What the page came to show meanwhile.
      if (latest) shot(latest, performance.now());
    },
    async stop() {
      const frames = Math.max(1, Math.ceil(now() * fps / 1000));
      await sharpening;
      stopped = true;
      clearTimeout(rest);
      await filming.stop();
      return { frames: Math.max(frames, (shots.at(-1)?.frame ?? 0) + 1), changes: changesIn(shots) };
    },
  };
}

/** The frames at which the picture changed to something else than what it blinks to and from. */
export function changesIn(shots: readonly Shot[]): number[] {
  return shots.filter(({ hash }, i) => !shots.slice(Math.max(0, i - BLINK), i).some((s) => s.hash === hash)
    && !shots.slice(i + 1, i + 1 + BLINK).some((s) => s.hash === hash)).map(({ frame }) => frame);
}
