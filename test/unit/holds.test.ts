import { expect, it } from "vitest";
import { holds } from "../../src/composer/holds.ts";
import { stepTimer } from "../../src/composer/steps.ts";

it("holds before the next steps once asked, until a step or a release, and not after a release (GH-222)", async () => {
  const held = holds();
  expect(held.wanted).toBe(false);
  await held.wait();
  held.input("hold");
  let went = false;
  const waiting = held.wait().then(() => { went = true; });
  await Promise.resolve();
  expect(went).toBe(false);
  held.input("step");
  await waiting;
  expect(held.wanted).toBe(true);
  held.input("release");
  expect(held.wanted).toBe(false);
  await held.wait();
});

it("passes each step's gate before it starts, and its wait isn't the step's (GH-222)", async () => {
  let now = 0;
  const gates: [number, number][] = [];
  const timer = stepTimer({ clock: { now: () => now }, idle: async () => true, sleep: async (ms) => { now += ms; },
    gate: async (index) => { gates.push([index, now]); now += 60_000; } });
  timer.comment("One");
  await timer.action(async () => {});
  timer.comment("Two");
  await timer.action(async () => {});
  await timer.finish();
  expect(gates.map(([index]) => index)).toEqual([0, 1]);
  expect(timer.steps.map(({ startMs }) => startMs)).toEqual([60_100, 120_300]);
  expect(timer.steps.every(({ startMs, endMs }) => endMs - startMs < 1000)).toBe(true);
});
