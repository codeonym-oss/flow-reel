// A person's input to a held run (story GH-110 decision 001), played on the page through the browser. What is typed is
// written nowhere (GH-223 decision 003).
import type { Page } from "playwright";
import type { Input } from "../../composer/input.ts";

/** How far a wheel's notch scrolls, in CSS pixels. */
const NOTCH = 100;
const WHEEL = { up: [0, -NOTCH], down: [0, NOTCH], left: [-NOTCH, 0], right: [NOTCH, 0] } as const;
const BUTTONS = { 1: "left", 2: "middle", 3: "right" } as const;
/** Keys the person holds while pressing another; pressed alone, they do nothing. */
const MODIFIERS = new Set(["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "OS"]);
const NAMES: Record<string, string> = { Spacebar: "Space", " ": "Space", Esc: "Escape" };

export async function playInput(page: Pick<Page, "mouse" | "keyboard">, input: Input, [width, height]: [number, number]): Promise<void> {
  switch (input.type) {
    case "move": case "down": case "up":
      await page.mouse.move(input.x * (width - 1), input.y * (height - 1));
      if (input.type !== "move") await page.mouse[input.type]({ button: BUTTONS[input.button ?? 1] });
      return;
    case "wheel": {
      const [dx, dy] = WHEEL[input.direction];
      return page.mouse.wheel(dx, dy);
    }
    case "paste": return page.keyboard.insertText(input.text);
    case "key": {
      if (MODIFIERS.has(input.key)) return;
      const held = [input.ctrl && "Control", input.alt && "Alt", input.meta && "Meta"].filter(Boolean);
      const character = [...input.key].length === 1;
      // A character typed as it is, whatever the person's layout; a combination or a named key as a key press.
      if (character && !held.length && input.key !== " ") return page.keyboard.insertText(input.key);
      if (input.shift) held.push("Shift");
      return page.keyboard.press([...held, NAMES[input.key] ?? (character ? input.key.toLowerCase() : input.key)].join("+"));
    }
  }
}
