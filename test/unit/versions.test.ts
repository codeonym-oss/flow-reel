// A reel's versions (GH-184), against composes made here.
import { rmSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { rememberWorkspace } from "../../src/host/data.ts";
import { reelFileOf, reelView } from "../../src/studio/scripts.ts";
import { compare, compareSteps, versions } from "../../src/studio/versions.ts";
import { findWorkspace } from "../../src/workspace/workspace.ts";
import { CONFIG, compose, folder, project, writeReel } from "./runs.ts";

vi.setConfig({ testTimeout: 30_000 });
const ID = CONFIG.workspace.id;

describe("a reel's versions", () => {
  it("are the done composes, newest first, the reel in the output folder marked", async () => {
    const [data, root] = [folder(), project()];
    rememberWorkspace(data, findWorkspace(root));
    const first = await compose(data, root, ["Open it.", "Save."], 4000);
    await compose(data, root, [], 0, "failed");
    await compose(data, root, ["Open it.", "Name it.", "Save it."], 5200, "done", "Serena");
    writeReel(join(root, "reels/out/a.reel"), ["Open it.", "Name it.", "Save it."], 5200);
    rmSync(join(first.dir, "reel"), { recursive: true });
    expect(versions(data, ID, "a")).toMatchObject([
      { number: 2, run: "shop/3", files: true, ms: 5200, voice: "Serena · qwen3-tts-0.6b", current: true },
      { number: 1, run: "shop/1", files: false }]);
    expect(() => compare(data, ID, "a", 1, 2)).toThrow("version 1 of a has no files any more");
    expect(() => reelView(data, ID, "a", "shop/1")).toThrow("shop/1's files were removed");
    expect(() => reelView(data, ID, "a", "shop/2")).toThrow("shop/2 didn't make a version of a");
    expect(reelView(data, ID, "a", "shop/3").steps.map(({ comment }) => comment)).toEqual(["Open it.", "Name it.", "Save it."]);
    expect(reelFileOf(data, ID, "a", "video.mp4", "shop/3")).toBe(join(data, "workspaces", ID, "runs/3/reel/video.mp4"));
  });

  it("compares two: the length, the voice and the steps", async () => {
    const [data, root] = [folder(), project()];
    rememberWorkspace(data, findWorkspace(root));
    await compose(data, root, ["Open it.", "Save."], 9400);
    await compose(data, root, ["Open it.", "Save it.", "Share it."], 5200, "done", "Serena");
    expect(compare(data, ID, "a", 1, 2)).toEqual({ from: 1, to: 2, msDiff: -4200, sameScript: true,
      voice: { before: "Ryan · qwen3-tts-0.6b", now: "Serena · qwen3-tts-0.6b" },
      steps: [{ change: "reworded", before: 2, now: 2, was: "Save.", comment: "Save it." }, { change: "added", now: 3, comment: "Share it." }] });
  });
});

describe("matching two versions' steps by their comments", () => {
  it("names added, removed and reworded steps, each by its number in its own version", () => {
    expect(compareSteps(["a", "b", "c"], ["a", "b", "c"])).toEqual([]);
    expect(compareSteps(["a", "b", "c"], ["x", "a", "c", "d"])).toEqual([
      { change: "added", now: 1, comment: "x" }, { change: "removed", before: 2, was: "b" }, { change: "added", now: 4, comment: "d" }]);
    expect(compareSteps(["a", "b", "c"], ["a", "B", "c"])).toEqual([{ change: "reworded", before: 2, now: 2, was: "b", comment: "B" }]);
    expect(compareSteps(["a", undefined], ["a", "said"])).toEqual([{ change: "reworded", before: 2, now: 2, comment: "said" }]);
  });
});
