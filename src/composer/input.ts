// A person's input to a held run (GH-223), as the studio sends it and the container plays it. Pure.

/**
 * What a person does in a held run's tab (GH-223 decision 002): the pointer at a share of the picture's width and
 * height, a wheel notch, a key with the modifiers held, or pasted text. It is never written anywhere (decision 003).
 */
export type Input =
  | { type: "move" | "down" | "up"; x: number; y: number; button?: 1 | 2 | 3 }
  | { type: "wheel"; direction: "up" | "down" | "left" | "right" }
  | { type: "key"; key: string; ctrl?: boolean; alt?: boolean; shift?: boolean; meta?: boolean }
  | { type: "paste"; text: string };

/** The input an event holds; throws what is wrong with it, never what it holds. */
export function readInput(value: unknown): Input {
  const event = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const share = (n: unknown) => typeof n === "number" && n >= 0 && n <= 1;
  const flags = ["ctrl", "alt", "shift", "meta"].every((flag) => event[flag] === undefined || typeof event[flag] === "boolean");
  switch (event.type) {
    case "move": case "down": case "up":
      if (!share(event.x) || !share(event.y)) throw new Error("a pointer's x and y must be shares of the picture, 0 to 1");
      if (event.button !== undefined && ![1, 2, 3].includes(event.button as number)) throw new Error("a pointer's button must be 1, 2 or 3");
      return event as Input;
    case "wheel":
      if (!["up", "down", "left", "right"].includes(event.direction as string)) throw new Error("a wheel's direction must be up, down, left or right");
      return event as Input;
    case "key":
      if (typeof event.key !== "string" || !event.key || event.key.length > 32 || !flags) throw new Error("a key must have a name and true or false modifiers");
      return event as Input;
    case "paste":
      if (typeof event.text !== "string") throw new Error("a paste must have text");
      return event as Input;
    default:
      throw new Error("an input's type must be move, down, up, wheel, key or paste");
  }
}
