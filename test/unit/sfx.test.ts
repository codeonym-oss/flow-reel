import { BREATH_MS } from "../../src/composer/pacing.ts";
import { expect, it } from "vitest";
import { planSfx, soundLogger } from "../../src/composer/sounds.ts";
import { SOUND_NAMES, Sounds, validateEvents, type ComposerEvent, type Sound } from "../../src/composer/schema/events.ts";
import { planTimeline, retimeEvents } from "../../src/composer/timeline.ts";

it("logs sounds immediately on the recording clock and rejects unknown names", () => {
  const events: ComposerEvent[] = [];
  const clock = { now: () => 123.5 };
  const sound = soundLogger(clock, events);
  expect(sound(Sounds.feedback.SUCCESS)).toBeUndefined();
  expect(events).toEqual([{ t: 123.5, type: "sound", name: "success" }]);
  expect(validateEvents({ version: 6, autoZoom: true, events })).toEqual([]);
  // unknown names must also fail in scripts written in plain JavaScript
  expect(() => sound("kaboom" as Sound)).toThrow('unknown sound "kaboom": use one of the Sounds constants from "flow-reel"');
  expect(events).toHaveLength(1);
  expect(validateEvents({ version: 6, autoZoom: true, events: [{ t: 0, type: "sound", name: "kaboom" }] })).not.toEqual([]);
});

it("replaces only nearby click audio at inclusive 150 ms boundaries and keeps every explicit cue", () => {
  const click = (t: number): ComposerEvent => ({ t, type: "click", at: [0, 0], button: "left", target: "button" });
  const events: ComposerEvent[] = [click(849.9), click(850), click(1150), click(1150.1),
    ...SOUND_NAMES.map((name): ComposerEvent => ({ t: 1000, type: "sound", name }))];
  const placed = planSfx(events, 2000);
  expect(placed.filter((p) => p.asset === "click").map((p) => p.sample)).toEqual([40795, 55205]);
  expect(placed.filter((p) => p.asset !== "click").map((p) => p.asset)).toEqual(SOUND_NAMES);
});

it("retimes cues through a hold exactly once and drops audio starting at the delivery end", () => {
  const timeline = planTimeline([{ index: 0, startMs: 0, actionEndMs: 100, endMs: 300,
    audio: { file: "one.wav", durationMs: 900 - BREATH_MS, sha256: "a".repeat(64) } }], { fps: 30, frames: 60, cutMs: 0 });
  const events: ComposerEvent[] = [{ t: 300, type: "sound", name: "success" }];
  expect(planSfx(retimeEvents(events, timeline), 2600)).toEqual([{ sample: 43200, asset: "success" }]);
  expect(planSfx([{ t: 1000, type: "sound", name: "error" }], 1000)).toEqual([]);
  expect(planSfx([{ t: 100, type: "type", text: "abc", charDelayMs: 0, target: "field" }], 1000))
    .toEqual([{ sample: 4800, asset: "typing0" }, { sample: 4800, asset: "typing1" }, { sample: 4800, asset: "typing2" }]);
  expect(planSfx([], 1000)).toEqual([]);
});

it("places fractional clicks and Unicode typing with deterministic tap variation", () => {
  const events: ComposerEvent[] = [
    { t: 300, type: "type", text: "", charDelayMs: 60, target: "field" },
    { t: 100, type: "type", text: "A😀e\u0301 ", charDelayMs: 60, target: "field" },
    { t: 0.125, type: "click", at: [0, 0], button: "left", target: "button" },
  ];
  const original = structuredClone(events);
  expect(planSfx(events, 1000)).toEqual([
    { sample: 6, asset: "click" },
    { sample: 4800, asset: "typing0" },
    { sample: 10560, asset: "typing1" },
    { sample: 10560, asset: "typing2" },
    { sample: 16320, asset: "typing0" },
    { sample: 16320, asset: "typing1" },
  ]);
  expect(events).toEqual(original);
});

it("plays one click sound for a double-click's two presses, but separate sounds for separate clicks", () => {
  const click = (t: number): ComposerEvent => ({ t, type: "click", at: [0, 0], button: "left", target: "button" });
  const clicks = planSfx([click(1000), click(1000.2), click(1500)], 2000).filter((p) => p.asset === "click");
  expect(clicks.map((p) => p.sample)).toEqual([48000, 72000]);
});

it("lays music under the reel: looped, faded in and out, at its level and volume, lower under speech (GH-266)", async () => {
  const { musicBed, MUSIC_FADE_IN, MUSIC_FADE_OUT } = await import("../../src/composer/media/sound-mix.ts");
  const track = Float32Array.from({ length: 48000 }, (_, i) => (i % 2 ? 0.5 : -0.5));
  const samples = 48000 * 5, level = 0.1, none = new Float32Array(samples);
  const bed = musicBed(track, samples, level, 1, none);
  expect(bed.length).toBe(samples);
  expect(Math.abs(bed[0])).toBe(0);
  expect(bed[samples - 1]).toBeCloseTo(0, 6);
  // Mid-way through its second loop, past the seam and the fades: the voice's level, 20 dB down.
  const steady = Math.abs(bed[48000 * 2 + 24001]);
  expect(steady).toBeCloseTo(level * 10 ** (-20 / 20), 6);
  expect(Math.abs(bed[MUSIC_FADE_IN / 2 + 1])).toBeCloseTo(steady / 2, 3);
  expect(Math.abs(bed[samples - MUSIC_FADE_OUT / 4])).toBeCloseTo(steady / 4, 2);
  // Each loop's seam fades through silence, so a cut in the track doesn't click.
  expect(Math.abs(bed[48000 * 2])).toBeLessThan(steady / 100);
  expect(Math.abs(musicBed(track, samples, level, 0.5, none)[48000 * 2 + 24001])).toBeCloseTo(steady / 2, 6);
  expect(musicBed(track, samples, level, 0, none).every((v) => Math.abs(v) === 0)).toBe(true);
  const ducked = musicBed(track, samples, level, 1, new Float32Array(samples).fill(1));
  expect(Math.abs(ducked[48000 * 2 + 24001])).toBeCloseTo(steady * 10 ** (-12 / 20), 6);
  // A track longer than the reel is cut, with no seam.
  const long = Float32Array.from({ length: samples * 2 }, () => 0.25);
  expect(musicBed(long, samples, level, 1, none)[48000 * 2]).toBeCloseTo(level * 10 ** (-20 / 20), 6);
});
