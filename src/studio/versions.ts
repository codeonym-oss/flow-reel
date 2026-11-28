// A reel's versions (GH-184): its script's composes that ended done, and what changed from one to another, read from
// their runs (story decision 001).
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { localSlug } from "../host/data.ts";
import { reelDir } from "../host/reel.ts";
import { readRunIn } from "../host/run-folder.ts";
import { type Tracked, trackedRuns } from "../host/tracker.ts";
import type { StepChange, VersionChanges, VersionView } from "./api.ts";
import { Refused } from "./workspaces.ts";
import { workspaceOf } from "./scripts.ts";

export interface Made { number: number; tracked: Tracked; reel: string }

const readJson = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return undefined; } };

/** The script's done composes, oldest first, numbered from 1; a version's reel is in its run's folder. */
export function made(data: string, id: string, name: string): Made[] {
  return trackedRuns(data, id).filter((run) => run.script === name && !run.state.kind && run.state.state === "done")
    .sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt))
    .map((tracked, i) => ({ number: i + 1, tracked, reel: reelDir(tracked.dir) }));
}

interface ReelText { ms: number; voice?: string; script?: string; comments: (string | undefined)[] }

function reelText(reel: string): ReelText | undefined {
  const transcript = readJson(join(reel, "transcript.json")) as { video?: { durationMs?: number }; steps?: { comment?: string }[] } | undefined;
  const manifest = readJson(join(reel, "manifest.json")) as { voice?: { adapter?: string; voice?: string }; script?: { sha256?: string } } | undefined;
  if (!transcript?.steps || !manifest) return undefined;
  const voice = manifest.voice?.adapter ? `${manifest.voice.voice ?? ""}${manifest.voice.voice ? " · " : ""}${manifest.voice.adapter}` : undefined;
  return { ms: transcript.video?.durationMs ?? 0, ...(voice ? { voice } : {}), ...(manifest.script?.sha256 ? { script: manifest.script.sha256 } : {}),
    comments: transcript.steps.map(({ comment }) => comment) };
}

export function versions(data: string, id: string, name: string): VersionView[] {
  const { known, workspace } = workspaceOf(data, id);
  const all = made(data, id, name);
  const shown = readJson(join(workspace.root, workspace.config.output, `${name}.reel`, "manifest.json")) as { script?: { sha256?: string } } | undefined;
  const current = [...all].reverse().find(({ tracked }) => readRunIn(tracked.dir)?.request.script.sha256 === shown?.script?.sha256);
  return all.reverse().map(({ number, tracked, reel }) => {
    const text = existsSync(join(reel, "manifest.json")) ? reelText(reel) : undefined;
    return { number, run: `${localSlug(known)}/${tracked.number}`, at: tracked.endedAt ?? tracked.startedAt, files: !!text,
      ...(text ? { ms: Math.round(text.ms), ...(text.voice ? { voice: text.voice } : {}) } : {}),
      ...(current?.number === number ? { current: true } : {}) };
  });
}

/** The steps of `before` and `now` matched by their comments, in order (decision 001). */
export function compareSteps(before: (string | undefined)[], now: (string | undefined)[]): StepChange[] {
  const n = before.length, m = now.length;
  const longest = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    longest[i]![j] = before[i] === now[j] ? longest[i + 1]![j + 1]! + 1 : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!);
  const changes: StepChange[] = [];
  let removed: number[] = [], added: number[] = [];
  const flush = () => {
    const paired = Math.min(removed.length, added.length);
    for (let k = 0; k < paired; k++) changes.push({ change: "reworded", before: removed[k]! + 1, now: added[k]! + 1,
      ...(before[removed[k]!] === undefined ? {} : { was: before[removed[k]!] }), ...(now[added[k]!] === undefined ? {} : { comment: now[added[k]!] }) });
    for (const i of removed.slice(paired)) changes.push({ change: "removed", before: i + 1, ...(before[i] === undefined ? {} : { was: before[i] }) });
    for (const j of added.slice(paired)) changes.push({ change: "added", now: j + 1, ...(now[j] === undefined ? {} : { comment: now[j] }) });
    removed = []; added = [];
  };
  let i = 0, j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && before[i] === now[j]) { flush(); i++; j++; }
    else if (j >= m || (i < n && longest[i + 1]![j]! >= longest[i]![j + 1]!)) removed.push(i++);
    else added.push(j++);
  }
  flush();
  return changes;
}

/** Version `to` compared with version `from`. */
export function compare(data: string, id: string, name: string, from: number, to: number): VersionChanges {
  const all = made(data, id, name);
  const text = (number: number) => {
    const version = all.find((one) => one.number === number);
    if (!version) throw new Refused(404, `${name} has no version ${number}`);
    const read = reelText(version.reel);
    if (!read) throw new Refused(404, `version ${number} of ${name} has no files any more`);
    return read;
  };
  const [before, now] = [text(from), text(to)];
  return { from, to, steps: compareSteps(before.comments, now.comments), msDiff: Math.round(now.ms - before.ms),
    ...(before.voice !== now.voice ? { voice: { ...(before.voice ? { before: before.voice } : {}), ...(now.voice ? { now: now.voice } : {}) } } : {}),
    sameScript: before.script !== undefined && before.script === now.script };
}

/** The reel folder of a version, by its run's id: a done compose of this script in this workspace (decision 002). */
export function versionReel(data: string, id: string, name: string, run: string): { dir: string; runDir: string } {
  const { known } = workspaceOf(data, id);
  const found = made(data, id, name).find(({ tracked }) => `${localSlug(known)}/${tracked.number}` === run);
  if (!found) throw new Refused(404, `${run} didn't make a version of ${name}`);
  if (!existsSync(join(found.reel, "manifest.json"))) throw new Refused(404, `${run}'s files were removed`);
  return { dir: found.reel, runDir: found.tracked.dir };
}
