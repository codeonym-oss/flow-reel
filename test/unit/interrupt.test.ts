import { expect, it } from "vitest";
import { holds } from "../../src/composer/holds.ts";
import { interruptSettings } from "../../src/composer/interrupt.ts";
import type { Question } from "../../src/composer/interrupt.ts";

it("refuses the interrupts that can't go on, before anything holds (GH-224)", () => {
  expect(interruptSettings("  Log in  ")).toEqual({ message: "Log in", autoResolve: false, until: false });
  expect(interruptSettings("Code?", { input: "secret", default: "000", timeout: 5000, autoResolve: true }))
    .toEqual({ message: "Code?", input: "secret", default: "000", timeout: 5000, autoResolve: true, until: false });
  expect(interruptSettings("Pay", { until: {}, timeout: "never" })).toMatchObject({ until: true, timeout: "never" });
  expect(() => interruptSettings("")).toThrow("needs a message");
  expect(() => interruptSettings("Pay", { until: {}, autoResolve: true })).toThrow("autoResolve can't go with until");
  expect(() => interruptSettings("Pay", { timeout: "never", autoResolve: true })).toThrow('timeout "never"');
  expect(() => interruptSettings("Code?", { input: "text", autoResolve: true })).toThrow("needs a default");
  expect(() => interruptSettings("Pay", { default: "x" })).toThrow("default goes with input");
  expect(() => interruptSettings("Pay", { input: "number" })).toThrow('"text" or "secret"');
  expect(() => interruptSettings("Pay", { timeout: 0 })).toThrow("more than 0");
  expect(() => interruptSettings("Pay", { wait: 1 } as never)).toThrow('unknown option "wait"');
});

const question: Question = { step: 1, message: "Log in", autoResolve: false };

it("asks with the capture stopped around it, and resolves to the value answered (GH-224)", async () => {
  const said: string[] = [];
  const held = holds({ asked: (q) => said.push(`asked ${q.message}`) });
  const around = { pause: async () => { said.push("pause"); }, resume: async () => { said.push("resume"); } };
  const asking = held.ask({ ...question, input: "text" }, around);
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(said).toEqual(["pause", "asked Log in"]);
  held.input('answer {"value":"grace"}');
  expect(await asking).toBe("grace");
  expect(said).toEqual(["pause", "asked Log in", "resume"]);
});

it("ends by itself when the element it waits for appears, and says so (GH-224)", async () => {
  const said: string[] = [];
  const held = holds({ resolved: () => said.push("resolved") });
  let there = false;
  const asking = held.ask(question, undefined, async () => there);
  await new Promise((resolve) => setTimeout(resolve, 600));
  expect(said).toEqual([]);
  there = true;
  expect(await asking).toBeUndefined();
  expect(said).toEqual(["resolved"]);
  // An answer meanwhile goes nowhere.
  held.input("answer {}");
});
