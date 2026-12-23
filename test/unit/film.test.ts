import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { afterEach, expect, it } from "vitest";
import { playInput } from "../../src/adapters/playwright/hands.ts";
import { captureFrames, forgetBefore } from "../../src/composer/media/capture-frames.ts";
import { changesIn, startFilm } from "../../src/composer/media/film.ts";

const dir = mkdtempSync(join(tmpdir(), "flow-reel-film-"));
afterEach(() => rmSync(dir, { recursive: true, force: true }));

it("keeps each picture once, where it appeared, sharpened once the page rests, and none from while it is paused", async () => {
  let shot!: (jpeg: Buffer, at: number) => void;
  let stopped = false;
  const film = await startFilm(dir, 50, async (given) => {
    shot = given;
    return { still: async () => Buffer.from("sharp"), stop: async () => { stopped = true; } };
  });
  const show = (picture: string) => shot(Buffer.from(picture), performance.now());
  show("a");
  show("a");
  await sleep(300);
  show("b");
  film.pause();
  const at = film.now();
  show("c");
  show("d");
  await sleep(100);
  expect(film.now()).toBe(at);
  film.resume();
  await sleep(40);
  const { frames, changes } = await film.stop();
  expect(stopped).toBe(true);
  const files = readdirSync(dir).map((name) => Number.parseInt(name, 10)).sort((x, y) => x - y);
  expect(files[0]).toBe(0);
  expect(changes).toEqual(files);
  expect(frames).toBeGreaterThan(files.at(-1)!);
  expect(readFileSync(join(dir, "0.jpg"), "utf8")).toBe("sharp");
  const capture = captureFrames(dir);
  expect(readFileSync(capture.file(files[1] - 1), "utf8")).toBe("sharp");
  expect(readFileSync(capture.file(frames + 100), "utf8")).toBe("d");
  // What is no longer shown when the video starts is deleted.
  forgetBefore(dir, files[1] + 1);
  expect(readdirSync(dir).map((name) => Number.parseInt(name, 10)).sort((x, y) => x - y)).toEqual(files.slice(1));
});

it("starts afresh on a picture taken after the call, and drops an older one that comes late", async () => {
  let shot!: (jpeg: Buffer, at: number) => void;
  const film = await startFilm(dir, 50, async (given) => {
    shot = given;
    return { still: async () => { await sleep(60); return Buffer.from("covered"); }, stop: async () => {} };
  });
  shot(Buffer.from("bare"), performance.now());
  const before = performance.now() - 5;
  const starting = film.fresh();
  shot(Buffer.from("bare too"), before);
  const frame = await starting;
  shot(Buffer.from("bare again"), before);
  await film.stop();
  forgetBefore(dir, frame);
  expect(readdirSync(dir)).toEqual([`${frame}.jpg`]);
  expect(readFileSync(captureFrames(dir).file(frame), "utf8")).toBe("covered");
});

it("starts afresh at the moment of the call when the browser has sent no picture yet", async () => {
  const film = await startFilm(dir, 50, async () => ({ still: async () => Buffer.from("covered"), stop: async () => {} }));
  await sleep(200);
  const frame = await film.fresh();
  await film.stop();
  expect(frame).toBeGreaterThanOrEqual(9);
  expect(readdirSync(dir)).toEqual([`${frame}.jpg`]);
});

it("starts afresh past a picture the browser was still drawing at the call, though it is stamped after it", async () => {
  let shot!: (jpeg: Buffer, at: number) => void;
  let stills = 0;
  const film = await startFilm(dir, 50, async (given) => {
    shot = given;
    return { still: async () => {
      // What was under way when the first still was asked for comes out before it.
      if (++stills === 1) { await sleep(20); shot(Buffer.from("bare late"), performance.now()); }
      await sleep(20);
      return Buffer.from("covered");
    }, stop: async () => {} };
  });
  shot(Buffer.from("bare"), performance.now());
  await sleep(40);
  const frame = await film.fresh();
  await film.stop();
  forgetBefore(dir, frame);
  expect(readdirSync(dir).map((name) => readFileSync(`${dir}/${name}`, "utf8"))).toEqual(["covered"]);
});

it("doesn't take a blinking cursor for a change", () => {
  const shots = ["page", "on", "off", "on", "off", "on", "next"].map((hash, i) => ({ frame: i * 30, hash }));
  expect(changesIn(shots)).toEqual([0, 180]);
});

it("plays a person's input on the page", async () => {
  const calls: unknown[][] = [];
  const say = (name: string) => async (...args: unknown[]) => { calls.push([name, ...args]); };
  const page = { mouse: { move: say("move"), down: say("down"), up: say("up"), wheel: say("wheel") },
    keyboard: { insertText: say("insert"), press: say("press") } } as unknown as Parameters<typeof playInput>[0];
  const size: [number, number] = [101, 51];
  await playInput(page, { type: "down", x: 0.5, y: 1, button: 3 }, size);
  await playInput(page, { type: "wheel", direction: "down" }, size);
  await playInput(page, { type: "key", key: "É" }, size);
  await playInput(page, { type: "key", key: "A", ctrl: true }, size);
  await playInput(page, { type: "key", key: "Tab", shift: true }, size);
  await playInput(page, { type: "key", key: "Shift", shift: true }, size);
  await playInput(page, { type: "paste", text: "hello" }, size);
  expect(calls).toEqual([["move", 50, 50], ["down", { button: "right" }], ["wheel", 0, 100], ["insert", "É"], ["press", "Control+a"], ["press", "Shift+Tab"], ["insert", "hello"]]);
});
