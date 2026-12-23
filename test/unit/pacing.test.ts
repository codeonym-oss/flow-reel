import { describe, expect, it } from "vitest";
import { clipPace, quietGaps } from "../../src/composer/pacing.ts";
import type { TranscriptStep } from "../../src/composer/schema/transcript.ts";

const RATE = 24000;
/** A clip of tones and silences, in milliseconds: positive for sound, negative for silence. */
const clip = (...parts: number[]) => Int16Array.from(parts.flatMap((ms) =>
  Array.from({ length: Math.abs(ms) * RATE / 1000 }, (_, i) => ms > 0 ? Math.round(8000 * Math.sin(i / 8)) : 0)));

describe("clipPace", () => {
  it("trims the silence around the speech, whatever the voice left", () => {
    expect(clipPace(clip(-300, 1000, -500), RATE, "ten letter")).toEqual({ startMs: 260, endMs: 1340, tempo: 1 });
  });

  it("slows a rushed clip to a comfortable rate, and never below 85 %", () => {
    expect(clipPace(clip(1000), RATE, "a".repeat(16))!.tempo).toBeCloseTo(0.938);
    expect(clipPace(clip(1000), RATE, "a".repeat(40))!.tempo).toBe(0.85);
    expect(clipPace(clip(1000), RATE, "a".repeat(15))!.tempo).toBe(1);
  });

  it("measures how fast the words are said, not the pauses between sentences", () => {
    expect(clipPace(clip(500, -1000, 500), RATE, "a".repeat(17))!.tempo).toBeCloseTo(0.882);
  });

  it("leaves a clip where nothing is heard", () => { expect(clipPace(clip(-500), RATE, "x")).toBeUndefined(); });
});

describe("quietGaps", () => {
  const step = (startMs: number): TranscriptStep => ({ index: 0, comment: "x", startMs, actionEndMs: startMs, endMs: startMs });
  const gaps = (o: Partial<Parameters<typeof quietGaps>[0]>) => quietGaps({ steps: [], events: [], changes: [], endMs: 10_000, speechMs: () => 2000, ...o });

  it("cuts a still, silent wait, keeping a moment to take in what appeared and one before what comes next", () => {
    expect(gaps({ steps: [step(0), step(8000)], changes: [2500] })).toEqual([{ t: 2000, durationMs: 300 }, { t: 3100, durationMs: 4700 }]);
  });

  it("keeps what is spoken over, what moves and what plays over the picture", () => {
    const changes = Array.from({ length: 100 }, (_, i) => i * 100);
    expect(gaps({ changes })).toEqual([]);
    expect(gaps({ steps: [step(0)], speechMs: () => 10_000 })).toEqual([]);
    expect(gaps({ events: [{ t: 0, type: "zoom", zoom: "out", ms: 9500 }] })).toEqual([]);
  });

  it("goes on at once when the pointer has arrived", () => {
    expect(gaps({ endMs: 3000, events: [{ t: 0, type: "move", from: [0, 0], to: [9, 9], durationMs: 700, easing: "easeInOutCubic" },
      { t: 2000, type: "click", at: [9, 9], button: "left", target: "b" }] })).toEqual([{ t: 800, durationMs: 1000 }]);
  });
});
