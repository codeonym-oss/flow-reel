// `interrupt`: a script asks a person to do something (story GH-110 decision 005, GH-224). Pure.

/** What a script passes `interrupt`, its `until` already a check of whether the element is there. */
export interface InterruptCall {
  until?: unknown;
  input?: unknown;
  default?: unknown;
  timeout?: unknown;
  autoResolve?: unknown;
}

/** An interrupt as the run's process sees it: its message, what it asks for, and how long it waits. */
export interface Question {
  /** The step it is in, 0-based. */
  step: number;
  message: string;
  input?: "text" | "secret";
  /** Milliseconds, or none: then `limits.held`. */
  timeout?: number | "never";
  autoResolve: boolean;
  /** It ends by itself when an element appears. */
  until?: true;
}

export interface InterruptSettings { message: string; input?: "text" | "secret"; default?: string; timeout?: number | "never"; autoResolve: boolean; until: boolean }

/** An interrupt's settings; throws what is wrong, before anything holds (GH-224 decision 002). */
export function interruptSettings(message: unknown, options: InterruptCall = {}): InterruptSettings {
  const word = "interrupt()";
  if (typeof message !== "string" || !message.trim()) throw new Error(`${word} needs a message: what the person is to do`);
  if (typeof options !== "object" || options === null) throw new Error(`${word}'s options must be an object`);
  const known = ["until", "input", "default", "timeout", "autoResolve"];
  const unknown = Object.keys(options).find((key) => !known.includes(key));
  if (unknown) throw new Error(`${word}: unknown option "${unknown}"; it takes ${known.join(", ")}`);
  const { until, input, default: fallback, timeout, autoResolve = false } = options;
  if (input !== undefined && input !== "text" && input !== "secret") throw new Error(`${word}: input must be "text" or "secret"`);
  if (fallback !== undefined && typeof fallback !== "string") throw new Error(`${word}: default must be a string`);
  if (fallback !== undefined && input === undefined) throw new Error(`${word}: default goes with input`);
  if (timeout !== undefined && timeout !== "never" && !(typeof timeout === "number" && timeout > 0 && Number.isFinite(timeout))) {
    throw new Error(`${word}: timeout must be milliseconds, more than 0, or "never"`);
  }
  if (typeof autoResolve !== "boolean") throw new Error(`${word}: autoResolve must be true or false`);
  if (autoResolve && until !== undefined) throw new Error(`${word}: autoResolve can't go with until: the element ends it`);
  if (autoResolve && timeout === "never") throw new Error(`${word}: autoResolve can't go with timeout "never": it would never go on`);
  if (autoResolve && input !== undefined && fallback === undefined) throw new Error(`${word}: autoResolve with input needs a default`);
  return { message: message.trim(), ...(input ? { input } : {}), ...(fallback === undefined ? {} : { default: fallback }),
    ...(timeout === undefined ? {} : { timeout }), autoResolve, until: until !== undefined };
}
