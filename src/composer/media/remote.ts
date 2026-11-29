// A person's input to a held run, played on the virtual display (story GH-110 decision 001, GH-223 decision 002): to the
// X display, not the page, so menus and choosers drawn outside the page get it too. What is typed goes to xdotool's
// and xclip's input, never their command lines, and is written nowhere (decision 003).
import { spawn, spawnSync } from "node:child_process";
import type { Input } from "../input.ts";
import { DISPLAY } from "./display.ts";

/** One program to run: its arguments, and what it reads on its input. */
export interface Play { program: "xdotool" | "xclip"; args: string[]; stdin?: string }

const WHEEL = { up: 4, down: 5, left: 6, right: 7 } as const;
/** DOM key names whose X keysym is named otherwise. */
const KEYSYMS: Record<string, string> = {
  Enter: "Return", Backspace: "BackSpace", ArrowUp: "Up", ArrowDown: "Down", ArrowLeft: "Left", ArrowRight: "Right",
  PageUp: "Prior", PageDown: "Next", " ": "space", Spacebar: "space", Esc: "Escape",
};
/** Keys the person holds while pressing another; pressed alone, they do nothing. */
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "OS"]);

/** What plays an input on a screen of `width` by `height` pixels; nothing, for a modifier pressed alone. */
export function playsFor(input: Input, [width, height]: [number, number]): Play[] {
  switch (input.type) {
    case "move": case "down": case "up": {
      const at = ["mousemove", String(Math.round(input.x * (width - 1))), String(Math.round(input.y * (height - 1)))];
      if (input.type === "move") return [{ program: "xdotool", args: at }];
      return [{ program: "xdotool", args: [...at, input.type === "down" ? "mousedown" : "mouseup", String(input.button ?? 1)] }];
    }
    case "wheel":
      return [{ program: "xdotool", args: ["click", String(WHEEL[input.direction])] }];
    case "paste":
      return [{ program: "xclip", args: ["-selection", "clipboard", "-in"], stdin: input.text },
        { program: "xdotool", args: ["key", "--clearmodifiers", "ctrl+v"] }];
    case "key": {
      if (MODIFIERS.has(input.key)) return [];
      // A character typed as it is, whatever the person's layout; a combination or a named key as a key press.
      if ([...input.key].length === 1 && !input.ctrl && !input.alt && !input.meta) {
        return [{ program: "xdotool", args: ["type", "--clearmodifiers", "--delay", "0", "--file", "-"], stdin: input.key }];
      }
      const single = [...input.key].length === 1;
      const key = KEYSYMS[input.key] ?? (single ? input.key.toLowerCase() : input.key);
      const held = [input.ctrl && "ctrl", input.alt && "alt", input.shift && "shift", input.meta && "super"].filter(Boolean);
      return [{ program: "xdotool", args: ["key", "--clearmodifiers", "--", [...held, key].join("+")] }];
    }
  }
}

let screen: [number, number] | undefined;
const screenSize = (): [number, number] => {
  if (screen) return screen;
  const out = spawnSync("xdotool", ["getdisplaygeometry"], { env: { ...process.env, DISPLAY }, encoding: "utf8" }).stdout.trim().split(/\s+/);
  const [width, height] = out.map(Number);
  if (!width || !height) throw new Error("the display isn't there");
  return (screen = [width, height]);
};

const run = ({ program, args, stdin }: Play) => new Promise<void>((done) => {
  const child = spawn(program, args, { env: { ...process.env, DISPLAY }, stdio: ["pipe", "ignore", "ignore"] });
  // A failed input is dropped: it says nothing of what it held.
  child.on("error", () => done()).on("exit", () => done());
  child.stdin.on("error", () => {});
  child.stdin.end(stdin ?? "");
});

let queue = Promise.resolve();
/** Plays an input after the ones before it. */
export function playInput(input: Input): void {
  queue = queue.then(async () => { for (const play of playsFor(input, screenSize())) await run(play); }).catch(() => {});
}
