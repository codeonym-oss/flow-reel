// The composer's ports (GH-27 decision 007; the card painter, GH-76 decision 003). The core depends on these interfaces; the adapters in
// src/adapters implement them, and src/cli.ts chooses which.
import type { Bounds, ComposerEvent, OverlayKind, Sound } from "./schema/events.ts";
import type { cardWords } from "./cards/words.ts";
import type { Input } from "./input.ts";
import type { FramePicture } from "./picture.ts";
import type { Transcript } from "./schema/transcript.ts";

export interface ClipRequest { index: number; text: string; file: string }

/** Speaks comments: writes one WAV per clip request. */
export interface Voice {
  /** How the transcript names this voice. */
  voice: NonNullable<Transcript["voice"]>;
  synthesize(jobs: readonly ClipRequest[]): Promise<void>;
}

/** What the composer gives a script while it runs. */
export interface Stage {
  /** Milliseconds on the recording's clock. */
  clock: { now(): number };
  events: ComposerEvent[];
  fps: number;
  /** Queues a comment: it opens the next step. */
  comment(text: string): void;
  sound(sound: Sound): void;
  /** Runs one action of the script inside its step, opening the step first when one is due. */
  action<T>(run: () => Promise<T>): Promise<T>;
  /** Runs `run` as an action of its step, played `factor` times faster in the video (GH-61). */
  speedUp(factor: number, run: () => Promise<unknown>): Promise<void>;
  /** Runs `run` as an action of its step, cut from the video and shown as a card (GH-62). */
  skip(run: () => Promise<unknown>, options?: unknown): Promise<void>;
  /** Throws when the effect word `word` can't be used here: inside a skip, nothing is seen (GH-62 decision 004). */
  checkEffect(word: string): void;
  /** The `card` words: each inserts a card into the video, as an action of its step (GH-76 decision 002). */
  card: ReturnType<typeof cardWords>;
  /**
   * Shows an overlay as an action of its step, until the script's next action (GH-76 decision 007): `bounds` finds the
   * element a callout or a highlight points at.
   */
  overlay(kind: OverlayKind, props: Record<string, unknown>, options: unknown, bounds?: () => Promise<Bounds | undefined>): Promise<void>;
  /** Runs the press of `combo` (Playwright's key names) as an action of its step, showing its keys (GH-284). */
  keys<T>(combo: string, run: () => Promise<T>): Promise<T>;
  /**
   * Asks a person to do something, as an action of its step (GH-224): holds the run until it is answered, or until
   * `appeared` finds the `until` element; resolves to the value typed, or the default.
   */
  interrupt(message: unknown, options: unknown, appeared?: () => Promise<boolean>): Promise<string | undefined>;
  /** Whether `text` holds a value typed for a `secret` interrupt: it may be typed only into a password or redacted
   * field (GH-225 decision 003). */
  secret(text: string): boolean;
}

/** One script, open in its E2E tool and ready to replay. */
export interface Session {
  /** Resolves to true once the app has stopped loading, or to false when it is still loading after a timeout. */
  idle(): Promise<boolean>;
  /** Films what the app shows: `shot` gets each picture the browser draws, and when, on `performance.now()`'s clock. */
  film(shot: (jpeg: Buffer, at: number) => void): Promise<Filming>;
  /** Plays a person's input to a held run. */
  play(input: Input): Promise<void>;
  /** Runs the script from start to end. */
  run(stage: Stage): Promise<void>;
  /** What the app shows now, and what the script's last action looked for (GH-170). */
  showing(): Promise<Showing>;
  close(): Promise<void>;
}

export interface Filming {
  /** What the app shows now, sharper than the pictures filmed. */
  still(): Promise<Buffer>;
  stop(): Promise<void>;
}

/** The page as a step failed: a picture, the target looked for, and the elements of its role with their boxes. */
export interface Showing {
  picture: Buffer;
  target?: string;
  /** The elements of the target's role, when it was looked for by role: at most 30. */
  elements: { name: string; box: Bounds }[];
}

export interface LoadedScript {
  /** CSS pixels. */
  viewport: [width: number, height: number];
  /** False when the script turned automatic zoom off. */
  autoZoom: boolean;
  /** The music under the reel (GH-266): its path, relative to the script, and its volume from 0 to 1. */
  music?: { file: string; volume: number };
  /** Opens the app. */
  open(): Promise<Session>;
}

/** The adapter for one E2E tool. */
export interface Integration {
  /** How the manifest names this integration. */
  name: string;
  load(scriptPath: string): Promise<LoadedScript>;
}

/** Where finished reels are kept. */
export interface ReelStore {
  /** Puts a finished reel, the folder `built`, at `reel`, replacing the one there only once the new one is complete. */
  publish(built: string, reel: string): Promise<void>;
}

/** One card page to draw, frame by frame. */
export interface PaintRequest {
  /** The page's URL on the card origin; its HTML is `html`. */
  url: string;
  html: string;
  /** The file to serve for a path on the card origin, or undefined: nothing else may load, the network is off. */
  file(pathname: string): string | undefined;
  /** CSS pixels, drawn at device scale `scale`. */
  viewport: [width: number, height: number];
  scale: number;
  /** When to draw each frame, in milliseconds after the page loaded, in order. */
  times: readonly number[];
  /** The first of them to draw; the page's clock passes through the ones before it. */
  from?: number;
  /** Where frame `i` (drawn at `times[i]`) goes, as a JPEG, or as a PNG when `transparent`. */
  frame(i: number): string;
  /** Draws on a transparent page, for an overlay. */
  transparent?: boolean;
}

/** Draws card and overlay pages on a frozen clock. */
export interface CardPainter {
  /** `paint` resolves, for each frame drawn, to the frame whose file shows it: one that looks like the last has none. */
  open(): Promise<{ paint(request: PaintRequest): Promise<number[]>; close(): Promise<void> }>;
}

/** The video's frames to draw, and the pictures they are made of. */
export interface ProjectRequest {
  pictures: readonly FramePicture[];
  /** The video's size, in pixels. */
  viewport: [width: number, height: number];
  fps: number;
  /** The files of the capture's frame `n`, a card's frame, and an overlay's frame. */
  sourceFile(n: number): string;
  cardFile(id: string, at: number): string;
  overlayFile(index: number, frame: number): string;
  /** Where the videos go. */
  work: string;
}

/** Draws the video's frames and encodes them. */
export interface Projector {
  /** Resolves to the videos that, joined in order, are the picture. */
  project(request: ProjectRequest): Promise<string[]>;
}
