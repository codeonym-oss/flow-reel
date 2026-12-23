// The reel's pace: how long to breathe between comments, how fast a comment may be spoken, and which silences to cut.
// Voices leave a different silence around every clip and rush some of them, and a recording waits in real time; here
// both are measured, so that every pause in the video is one this file decided. Pure.
import type { ComposerEvent } from "./schema/events.ts";
import type { TranscriptStep } from "./schema/transcript.ts";

/** The breath after a comment, before the next may start. */
export const BREATH_MS = 550;
/** The silence kept around a clip's speech: enough for a soft first or last sound. */
const EDGE_MS = 40;
/** Quieter than this share of the clip's peak isn't speech. */
const QUIET = 0.012;
/** A silence inside a comment at least this long is a pause, not part of how fast its words are said. */
const PAUSE_MS = 200;
/** The fastest comfortable speech, in letters a second between pauses, and the most a clip is slowed for it. */
const LETTERS_PER_SECOND = 15;
const MIN_TEMPO = 0.85;

/** How to play a clip: the part that holds its speech, and at what tempo. */
export interface ClipPace { startMs: number; endMs: number; tempo: number }

/** The pace of a clip saying `text`, or undefined when nothing is heard in it. */
export function clipPace(pcm: Int16Array, rate: number, text: string): ClipPace | undefined {
  const window = Math.round(rate / 100);
  const peaks: number[] = [];
  for (let at = 0; at < pcm.length; at += window) {
    let peak = 0;
    for (let i = at; i < Math.min(pcm.length, at + window); i++) peak = Math.max(peak, Math.abs(pcm[i]));
    peaks.push(peak);
  }
  const floor = Math.max(1, peaks.reduce((a, b) => Math.max(a, b), 0) * QUIET);
  const heard = peaks.flatMap((peak, i) => peak > floor ? [i] : []);
  if (!heard.length) return undefined;
  let spokenMs = (heard.at(-1)! - heard[0] + 1) * 10;
  for (let i = 1; i < heard.length; i++) {
    const silent = (heard[i] - heard[i - 1] - 1) * 10;
    if (silent >= PAUSE_MS) spokenMs -= silent;
  }
  const letters = text.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  const tempo = Math.max(MIN_TEMPO, Math.min(1, LETTERS_PER_SECOND * spokenMs / 1000 / Math.max(1, letters)));
  return { startMs: Math.max(0, heard[0] * 10 - EDGE_MS), endMs: Math.min(pcm.length * 1000 / rate, (heard.at(-1)! + 1) * 10 + EDGE_MS),
    // A change this small isn't heard, and a clip already slowed isn't slowed again.
    tempo: tempo > 0.97 ? 1 : Number(tempo.toFixed(3)) };
}

/** How long a still, silent screen is kept: to take in what just appeared, once a pointer arrived, and before what comes next. */
const TAKE_IN_MS = 600, ARRIVED_MS = 100, LEAD_MS = 200;
/** A pointer's click is seen for this long: its ripple. */
const CLICK_MS = 600;

/** When an event is seen or heard, on the capture's clock. */
function seen(event: ComposerEvent): [from: number, to: number] {
  const { t } = event;
  switch (event.type) {
    case "move": case "scroll": case "speed": case "skip": return [t, t + event.durationMs];
    case "type": return [t, t + event.charDelayMs * event.text.length];
    case "zoom": case "flash": case "overlay": return [t, t + event.ms];
    case "click": return [t, t + CLICK_MS];
    default: return [t, t];
  }
}

/**
 * The silences to cut, on the capture's clock: where nobody speaks, the picture is still and nothing plays over it, for
 * longer than it takes to take in. `changes` are the times the picture changed; `speechMs`, how long a step's comment
 * takes from the step's start, its breath included.
 */
export function quietGaps({ steps, events, changes, endMs, speechMs }: { steps: readonly TranscriptStep[]; events: readonly ComposerEvent[];
  changes: readonly number[]; endMs: number; speechMs(step: TranscriptStep): number }): { t: number; durationMs: number }[] {
  const busy = [
    ...steps.map((s) => ({ span: [s.startMs, s.startMs + speechMs(s)], after: 0 })),
    ...events.map((e) => ({ span: seen(e), after: e.type === "move" ? ARRIVED_MS : TAKE_IN_MS })),
    ...changes.map((t) => ({ span: [t, t], after: TAKE_IN_MS })),
  ].sort((a, b) => a.span[0] - b.span[0]);
  const gaps: { t: number; durationMs: number }[] = [];
  // What was seen or heard lasts until `until`, and stays until `keep` to be taken in.
  let until = 0, keep = TAKE_IN_MS;
  for (const { span: [from, to], after } of [...busy, { span: [endMs, endMs], after: 0 }]) {
    if (from - LEAD_MS - keep > 0 && from > until) gaps.push({ t: keep, durationMs: from - LEAD_MS - keep });
    until = Math.max(until, to);
    keep = Math.max(keep, to + after);
  }
  return gaps;
}
