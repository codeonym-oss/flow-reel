// A reel's versions (GH-184), against composes made here.
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { rememberWorkspace } from "../../src/host/data.ts";
import { sha256Text } from "../../src/host/files.ts";
import { openJournal } from "../../src/host/journal.ts";
import { reelFileOf, reelView } from "../../src/studio/scripts.ts";
import { compare, compareSteps, versions } from "../../src/studio/versions.ts";
import { findWorkspace } from "../../src/workspace/workspace.ts";
import { CONFIG, folder, project, startRun } from "./runs.ts";

vi.setConfig({ testTimeout: 30_000 });
const ID = CONFIG.workspace.id;

function writeReel(dir: string, comments: (string | undefined)[], ms: number, voice = "Ryan") {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "transcript.json"), JSON.stringify({ version: 2, video: { durationMs: ms },
    steps: comments.map((comment, index) => ({ index, ...(comment === undefined ? {} : { comment }), startMs: index * 1000, endMs: index * 1000 + 900 })) }));
  writeFileSync(join(dir, "events.json"), JSON.stringify({ version: 6, events: [] }));
  writeFileSync(join(dir, "video.mp4"), "mp4");
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ version: 1, script: { file: "a.reel.ts", sha256: sha256Text("a") },
    voice: { adapter: "qwen3-tts-0.6b", voice }, files: [{ path: "video.mp4", bytes: 3, sha256: "" }] }));
}

/** A compose of `a` that ended `state`, its reel in its run's folder. */
async function compose(data: string, root: string, comments: (string | undefined)[], ms: number, state: "done" | "failed" = "done", voice?: string) {
  const run = await startRun(data, root);
  const journal = openJournal(run.dir);
  for (const phase of ["record", "voice", "plan", "render", "publish"] as const) {
    journal.append({ type: "phase-started", phase });
    if (state === "failed" && phase === "publish") break;
    journal.append({ type: "phase-finished", phase });
  }
  if (state === "done") {
    journal.append({ type: "done", reel: "reels/out/a.reel" });
    writeReel(join(run.dir, "reel"), comments, ms, voice);
  } else journal.append({ type: "failed", phase: "publish", message: "no" });
  journal.close();
  return run;
}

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
