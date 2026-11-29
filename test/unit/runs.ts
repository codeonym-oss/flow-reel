// A run in a throwaway data folder, for the tests of what drives and watches one.
import type { OtherKind } from "../../src/run/phases.ts";
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach } from "vitest";
import { sha256Text } from "../../src/host/files.ts";
import { openJournal } from "../../src/host/journal.ts";
import { makeResult } from "../../src/host/results.ts";
import { type Run, createRun } from "../../src/host/run-folder.ts";
import { type Phase, RESULTS, type ResultPhase } from "../../src/run/phases.ts";
import { resolveSettings } from "../../src/settings.ts";
import type { Config } from "../../src/workspace/config.ts";
import { findScript, reelFolder } from "../../src/workspace/workspace.ts";

const dirs: string[] = [];
// A run's process ends just after its last entry, and Windows keeps its folder until then. Not rmSync: Node 22's
// doesn't retry a folder that is busy itself.
afterEach(async () => { for (const dir of dirs.splice(0)) await rm(dir, { recursive: true, force: true, maxRetries: 10 }); });

export function folder(): string {
  const dir = realpathSync(mkdtempSync(join(tmpdir(), "flow-reel-run-")));
  dirs.push(dir);
  return dir;
}

export const CONFIG: Config = { version: 2, workspace: { id: "abcdefghijkl", slug: "shop", title: "Shop" }, scripts: "reels", output: "reels/out" };

/** A workspace with one script, `a`. */
export function project(): string {
  const root = folder();
  writeFileSync(join(root, "flow-reel.json"), JSON.stringify(CONFIG));
  mkdirSync(join(root, "reels"));
  writeFileSync(join(root, "reels/a.reel.ts"), "a");
  return root;
}

export function startRun(data: string, root = project(), kind?: OtherKind): Promise<Run> {
  const found = findScript(join(root, "reels/a.reel.ts"));
  return createRun(data, { ...found, settings: resolveSettings(undefined, { voice: "qwen3-tts-0.6b" }), sound: true, reel: reelFolder(found.workspace, found.script),
    credentials: [], flowReel: "0.8.0", from: "terminal", ...(kind ? { kind } : {}) });
}

/** Does a phase without a container: its result holds one file. */
export async function doPhase(run: Run, phase: Phase): Promise<void> {
  if (!(RESULTS as readonly Phase[]).includes(phase)) return;
  await makeResult(run.dir, phase as ResultPhase, async (out) => { writeFileSync(join(out, `${phase}.txt`), phase); });
}

/** A reel of `a` with these comments, as a compose writes it. */
export function writeReel(dir: string, comments: (string | undefined)[], ms: number, voice = "Ryan") {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "transcript.json"), JSON.stringify({ version: 2, video: { file: "video.mp4", durationMs: ms },
    steps: comments.map((comment, index) => ({ index, ...(comment === undefined ? {} : { comment }), startMs: index * 1000, endMs: index * 1000 + 900 })) }));
  writeFileSync(join(dir, "events.json"), JSON.stringify({ version: 6, events: [] }));
  writeFileSync(join(dir, "video.mp4"), "mp4");
  writeFileSync(join(dir, "manifest.json"), JSON.stringify({ version: 1, script: { file: "a.reel.ts", sha256: sha256Text("a") },
    voice: { adapter: "qwen3-tts-0.6b", voice }, files: [{ path: "video.mp4", bytes: 3, sha256: "" }] }));
}

/** A compose of `a` that ended `state`, its reel in its run's folder. */
export async function compose(data: string, root: string, comments: (string | undefined)[], ms: number, state: "done" | "failed" = "done", voice?: string) {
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
