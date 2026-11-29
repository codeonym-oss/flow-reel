import { describe, expect, it } from "vitest";
import { playsFor } from "../../src/composer/media/remote.ts";
import { readInput } from "../../src/composer/input.ts";

const SCREEN: [number, number] = [1280, 720];

describe("a person's input to a held run (GH-223)", () => {
  it("is a pointer, a wheel notch, a key or a paste, and a wrong one says what is wrong, not what it holds", () => {
    expect(readInput({ type: "down", x: 0.5, y: 1, button: 3 })).toEqual({ type: "down", x: 0.5, y: 1, button: 3 });
    expect(() => readInput({ type: "move", x: 2, y: 0 })).toThrow("shares of the picture");
    expect(() => readInput({ type: "wheel", direction: "in" })).toThrow("up, down, left or right");
    expect(() => readInput({ type: "key", key: "a", ctrl: "yes" })).toThrow("true or false modifiers");
    expect(() => readInput({ type: "paste", text: 7 })).toThrow("a paste must have text");
    expect(() => readInput({ type: "type", text: "hunter2" })).toThrow(/^an input's type must be/);
    for (const wrong of [{ type: "key", key: "hunter2".repeat(5) }, { type: "type", text: "hunter2" }]) {
      try { readInput(wrong); } catch (error) { expect((error as Error).message).not.toContain("hunter2"); }
    }
  });

  it("plays on the display, with what is typed on the programs' input, never their arguments", () => {
    expect(playsFor({ type: "move", x: 0.5, y: 0.5 }, SCREEN)).toEqual([{ program: "xdotool", args: ["mousemove", "640", "360"] }]);
    expect(playsFor({ type: "up", x: 1, y: 0, button: 3 }, SCREEN)).toEqual([{ program: "xdotool", args: ["mousemove", "1279", "0", "mouseup", "3"] }]);
    expect(playsFor({ type: "wheel", direction: "down" }, SCREEN)).toEqual([{ program: "xdotool", args: ["click", "5"] }]);
    expect(playsFor({ type: "key", key: "é", shift: true }, SCREEN)).toEqual([{ program: "xdotool", args: ["type", "--clearmodifiers", "--delay", "0", "--file", "-"], stdin: "é" }]);
    expect(playsFor({ type: "key", key: "A", ctrl: true, shift: true }, SCREEN)[0]!.args.at(-1)).toBe("ctrl+shift+a");
    expect(playsFor({ type: "key", key: "Enter" }, SCREEN)[0]!.args.at(-1)).toBe("Return");
    expect(playsFor({ type: "key", key: "ArrowDown", alt: true }, SCREEN)[0]!.args.at(-1)).toBe("alt+Down");
    expect(playsFor({ type: "key", key: "Shift", shift: true }, SCREEN)).toEqual([]);
    const paste = playsFor({ type: "paste", text: "hunter2" }, SCREEN);
    expect(paste).toEqual([{ program: "xclip", args: ["-selection", "clipboard", "-in"], stdin: "hunter2" },
      { program: "xdotool", args: ["key", "--clearmodifiers", "ctrl+v"] }]);
    for (const play of paste) expect(play.args.join(" ")).not.toContain("hunter2");
  });
});
