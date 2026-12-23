import { describe, expect, it } from "vitest";
import { isGpu } from "../../src/adapters/chromium/gpu.ts";
import { transitionFrames } from "../../src/composer/cards/transition.ts";
import { planPicture, shownFrames } from "../../src/composer/picture.ts";
import type { CardJob } from "../../src/composer/cards/job.ts";
import type { Timeline } from "../../src/composer/timeline.ts";

const timeline = (o: Partial<Timeline>): Timeline => ({ fps: 30, sourceFrames: 10, cutFrames: 0, frames: 10, insertions: [], stretches: [], skips: [], cards: [], steps: [], ...o });

describe("shownFrames", () => {
  it("repeats the frame before a hold, plays a card at its frame, and leaves a skip out", () => {
    expect(shownFrames(timeline({ sourceFrames: 6, cutFrames: 1, insertions: [{ frame: 2, frames: 2 }, { frame: 3, frames: 2, card: { id: "card0" } }],
      skips: [{ frame: 3, frames: 2 }] }))).toEqual([{ source: 1 }, { source: 1 }, { source: 1 }, { source: 2 }, { card: "card0", at: 0 }, { card: "card0", at: 1 }, { source: 5 }]);
  });

  it("shows frame floor(i × factor) of a stretch", () => {
    expect(shownFrames(timeline({ sourceFrames: 7, stretches: [{ frame: 1, frames: 5, kept: 3, factor: 2, startMs: 0, endMs: 0 }] })))
      .toEqual([0, 1, 3, 5, 6].map((source) => ({ source })));
  });
});

const job = { id: "card0", kind: "chapter", props: {}, theme: {}, enter: "fade", exit: "cut", frame: 2, frames: 30 } as unknown as CardJob;

it("fits a card's transitions in its frames", () => {
  const [enter, exit] = transitionFrames({ ...job, exit: "fade", frames: 5 }, 30);
  expect(enter + exit).toBeLessThanOrEqual(4);
  expect(transitionFrames(job, 30)[1]).toBe(0);
});

it("describes still frames alike, so that they are drawn once, and mixes a card with the app's frame before it", () => {
  const span = { id: "card0", frame: 2, frames: 30, startMs: 2000 / 30, endMs: 32_000 / 30 };
  const pictures = planPicture([], { viewport: [960, 540], source: [1280, 720], autoZoom: true, cards: [job], overlays: [],
    timeline: timeline({ sourceFrames: 4, frames: 34, insertions: [{ frame: 2, frames: 30, card: { id: "card0" } }], cards: [span] }) });
  expect(pictures).toHaveLength(34);
  expect(pictures[2].card).toMatchObject({ at: 0, mix: { transition: "fade", k: 0, other: 1, entering: true } });
  expect(pictures[31].card).toEqual({ id: "card0", at: 29 });
  expect({ ...pictures[1], source: 0 }).toEqual({ ...pictures[0], source: 0 });
});

it("tells a GPU from software drawing under a GPU's name", () => {
  expect(isGpu("ANGLE (AMD, AMD Radeon Vega 8 Graphics (radeonsi raven), OpenGL ES 3.2)")).toBe(true);
  for (const name of [null, "", "ANGLE (Mesa, llvmpipe (LLVM 17.0.6, 256 bits), OpenGL ES 3.2)", "Google SwiftShader"]) expect(isGpu(name)).toBe(false);
});
