import { describe, expect, it } from "vitest";
import { KEYS_MS, keyCaps, overlayBody } from "../../src/composer/cards/overlays.ts";
import type { ComposerEvent, OverlayEvent } from "../../src/composer/schema/events.ts";
import { validateEvents } from "../../src/composer/schema/events.ts";
import { stepTimer } from "../../src/composer/steps.ts";

const keysEvent = (keys: string[] | undefined) => (t: number): OverlayEvent | undefined =>
  keys && { t, type: "overlay", overlay: "keys", props: { keys }, ms: KEYS_MS, theme: "ink", durationMs: KEYS_MS };

describe("the keys a script presses (GH-284)", () => {
  it("names each key of a combo as a keycap", () => {
    expect(keyCaps("Control+K")).toEqual(["Ctrl", "K"]);
    expect(keyCaps("Meta+Shift+p")).toEqual(["⌘", "Shift", "P"]);
    expect(keyCaps("ControlOrMeta+Enter")).toEqual(["Ctrl", "Enter"]);
    expect(keyCaps("Escape")).toEqual(["Esc"]);
    expect(keyCaps("ArrowDown")).toEqual(["↓"]);
    expect(keyCaps("Shift+Tab")).toEqual(["Shift", "Tab"]);
    expect(keyCaps("Control+KeyS")).toEqual(["Ctrl", "S"]);
    expect(keyCaps("Control++")).toEqual(["Ctrl", "+"]);
    expect(keyCaps(" ")).toEqual(["Space"]);
    expect(keyCaps("F5")).toEqual(["F5"]);
  });

  it("shows nothing for a character typed alone, which may be a password's", () => {
    expect(keyCaps("a")).toBeUndefined();
    expect(keyCaps("+")).toBeUndefined();
    expect(keyCaps("é")).toBeUndefined();
    expect(keyCaps("Shift+a")).toEqual(["Shift", "A"]);
  });

  it("logs the keys at the press as an action of its step, and nothing inside a stretch", async () => {
    let now = 0;
    const timer = stepTimer({ clock: { now: () => now }, sleep: async (ms) => { now += ms; }, idle: async () => true, warn: () => {} });
    const events: ComposerEvent[] = [];
    let before = -1;
    const pressed = await timer.keys(async () => { before = now; now += 40; return "pressed"; }, keysEvent(["Ctrl", "K"]), events);
    expect(pressed).toBe("pressed");
    await timer.keys(async () => {}, keysEvent(undefined), events);
    await timer.speedUp(4, () => timer.keys(async () => {}, keysEvent(["Esc"]), events), events);
    await timer.finish();
    const keys = events.filter((e) => e.type === "overlay");
    expect(keys).toEqual([{ t: before + 40, type: "overlay", overlay: "keys", props: { keys: ["Ctrl", "K"] }, ms: KEYS_MS, theme: "ink", durationMs: KEYS_MS }]);
    expect(validateEvents({ version: 6, autoZoom: true, events: keys })).toEqual([]);
  });

  it("draws the keycaps at the bottom of the screen, escaped, joined by a plus", () => {
    const body = overlayBody("keys", { keys: ["Ctrl", "<"] }, [1920, 1080]);
    expect(body).toContain('<div class="keys"><kbd>Ctrl</kbd><span class="plus">+</span><kbd>&lt;</kbd></div>');
  });
});
