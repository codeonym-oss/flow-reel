// What the Scripts screen reads (GH-136): a workspace's scripts with what their last reel holds, a script's source with the
// lines changed since that reel, and opening a script by its path.
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join } from "node:path";
import { type KnownWorkspace, knownWorkspaces, localSlug, rememberWorkspace } from "../host/data.ts";
import { sha256Text, writeDurable } from "../host/files.ts";
import { readRunIn } from "../host/run-folder.ts";
import { reelFile, reelOf } from "../host/score.ts";
import { verifyReel } from "../reel.ts";
import { type Tracked, trackedRuns } from "../host/tracker.ts";
import { readConfig } from "../workspace/config.ts";
import { type Workspace, type WorkspaceScript, findScript, listScripts, reelFolder, workspaceAt } from "../workspace/workspace.ts";
import type { NewScript, OpenedScript, ReelCheck, ReelCounts, ReelView, SavedScript, SaveScript, ScriptSource, ScriptsView, ScriptView } from "./api.ts";
import type { OnSave } from "./on-save.ts";
import { versionReel } from "./versions.ts";
import { Refused, view } from "./workspaces.ts";

/** The workspace with this id, and its folder that still holds it. */
export function workspaceOf(data: string, id: string): { known: KnownWorkspace; workspace: Workspace } {
  const known = knownWorkspaces(data).find((one) => one.id === id);
  if (!known) throw new Refused(404, `there is no workspace ${id} on this computer`);
  for (const root of known.roots) {
    try {
      const found = readConfig(root);
      if (found?.kind === "config" && found.config.workspace.id === id) return { known, workspace: workspaceAt(root, found.config) };
    } catch { /* another folder may still hold it */ }
  }
  throw new Refused(404, `${known.title}'s folder is gone (${known.roots[0]})`);
}

export function scriptOf(workspace: Workspace, name: string): WorkspaceScript {
  const script = listScripts(workspace).find((one) => one.name === name);
  if (!script) throw new Refused(404, `${workspace.config.workspace.title} has no script ${name}`);
  return script;
}

const readJson = (file: string): unknown => { try { return JSON.parse(readFileSync(file, "utf8")); } catch { return undefined; } };

const EFFECTS = new Set(["zoom", "flash", "speed", "skip", "overlay"]);

/** What a reel's files say it holds; undefined without a complete reel. */
function counts(reel: string): (ReelCounts & { at: string; script: string }) | undefined {
  const transcript = readJson(join(reel, "transcript.json")) as { video?: { durationMs?: number }; steps?: { comment?: string }[] } | undefined;
  const events = readJson(join(reel, "events.json")) as { events?: { type?: string }[] } | undefined;
  const manifest = readJson(join(reel, "manifest.json")) as { script?: { sha256?: string } } | undefined;
  if (!transcript?.steps || !events?.events || !manifest?.script?.sha256) return undefined;
  const kinds = events.events.map(({ type }) => type ?? "");
  return { steps: transcript.steps.length, comments: transcript.steps.filter(({ comment }) => comment?.trim()).length,
    sounds: kinds.filter((type) => type === "sound").length, effects: kinds.filter((type) => EFFECTS.has(type)).length,
    cards: kinds.filter((type) => type === "card").length, ms: transcript.video?.durationMs ?? 0,
    at: statSync(join(reel, "manifest.json")).mtime.toISOString(), script: manifest.script.sha256 };
}

/** The finished run of this script that ran it as it was at `sha256`, newest first. */
function madeBy(tracked: Tracked[], name: string, sha256: string): { tracked: Tracked; run: NonNullable<ReturnType<typeof readRunIn>> } | undefined {
  for (const one of tracked) {
    // A check is done too, and made no reel.
    const run = one.state.state === "done" && !one.state.kind ? readRunIn(one.dir) : undefined;
    if (run?.request.script.name === name && run.request.script.sha256 === sha256) return { tracked: one, run };
  }
  return undefined;
}

export async function scripts(data: string, id: string, onSave: Pick<OnSave, "isOn" | "failure">): Promise<ScriptsView> {
  const { known, workspace } = workspaceOf(data, id);
  const tracked = trackedRuns(data, id);
  const list = await Promise.all(listScripts(workspace).map(async (script): Promise<ScriptView> => {
    const reel = counts(reelFolder(workspace, script));
    const own = tracked.filter((run) => run.script === script.name);
    const runs = await Promise.all(own.filter((run) => !run.state.kind).slice(0, 5).map((run) => view(known, run)));
    const checked = own.find((run) => run.state.kind === "check");
    const check = checked && await view(known, checked);
    return { name: script.name, path: script.path, ...(reel ? { reel: { steps: reel.steps, comments: reel.comments, sounds: reel.sounds,
      effects: reel.effects, cards: reel.cards, ms: reel.ms, at: reel.at, changed: reel.script !== sha256Text(readFileSync(script.file, "utf8")) } } : {}),
      runs, ...(check ? { check } : {}), onSave: onSave.isOn(script.file),
      ...(onSave.failure(script.file) ? { onSaveFailed: onSave.failure(script.file) } : {}) };
  }));
  const { workspace: identity, scripts: folder } = workspace.config;
  return { workspace: { id, slug: localSlug(known), title: identity.title, root: workspace.root, scripts: folder }, scripts: list };
}

/** The lines of `now` (from 1) that aren't in `before`, by their longest common subsequence. */
export function changedLines(before: string[], now: string[]): number[] {
  const n = before.length, m = now.length;
  const longest = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      longest[i]![j] = before[i] === now[j] ? longest[i + 1]![j + 1]! + 1 : Math.max(longest[i + 1]![j]!, longest[i]![j + 1]!);
    }
  }
  const changed: number[] = [];
  let i = 0, j = 0;
  while (j < m) {
    if (i < n && before[i] === now[j]) { i++; j++; }
    else if (i < n && longest[i + 1]![j]! >= longest[i]![j + 1]!) i++;
    else changed.push(++j);
  }
  return changed;
}

const LONGEST_DIFF = 5000;

export function source(data: string, id: string, name: string): ScriptSource {
  const { workspace } = workspaceOf(data, id);
  const script = scriptOf(workspace, name);
  const text = readFileSync(script.file, "utf8");
  const lines = text.split(/\r?\n/);
  const base = { name, path: script.path, lines, sha256: sha256Text(text) };
  const reel = counts(reelFolder(workspace, script));
  if (!reel) return { ...base, changed: [], noReel: true };
  if (reel.script === sha256Text(text)) return { ...base, changed: [] };
  // The run that made the reel copied the script as it was then.
  const made = madeBy(trackedRuns(data, id), name, reel.script);
  const copy = made && join(made.tracked.dir, "scripts", made.run.request.script.path);
  if (!copy || !existsSync(copy)) return { ...base, changed: "unknown" };
  const before = readFileSync(copy, "utf8").split(/\r?\n/);
  if (before.length > LONGEST_DIFF || lines.length > LONGEST_DIFF) return { ...base, changed: "unknown" };
  return { ...base, changed: changedLines(before, lines) };
}

/**
 * Saves the editor's text to the script (GH-257 decisions 001, 002): only while the file still has the hash the
 * editor started from, so a change made elsewhere is never lost; in a temporary file renamed over it, keeping its
 * line endings.
 */
export function saveScript(data: string, { workspace: id, name, text, from }: SaveScript): SavedScript {
  const { workspace } = workspaceOf(data, id);
  const script = scriptOf(workspace, name);
  const now = readFileSync(script.file, "utf8");
  if (sha256Text(now) !== from) throw new Refused(409, `${script.path} changed since you opened it`);
  const saved = now.includes("\r\n") ? text.replace(/\r?\n/g, "\r\n") : text;
  const temporary = `${script.file}.${process.pid}.saving`;
  try {
    writeDurable(temporary, saved);
    renameSync(temporary, script.file);
  } finally { rmSync(temporary, { force: true }); }
  return { sha256: sha256Text(saved) };
}

/** A script's name: lowercase words with dashes, in folders if it likes (`admin/refund`). */
const NAME = /^[a-z0-9]+(-[a-z0-9]+)*(\/[a-z0-9]+(-[a-z0-9]+)*)*$/;

/** What a new script starts from (GH-260): the page opened, one comment over a first action to replace. */
export const starter = (url: string, title: string) => `import { script } from "flow-reel";

export default script({ url: ${JSON.stringify(url)} }, async ({ page, comment }) => {
  comment(${JSON.stringify(`This is ${title}.`)});
  await page.locator("body").hover();
});
`;

/** Makes a new script in the workspace's scripts folder from the starter; never replaces one (GH-260). */
export function newScript(data: string, { workspace: id, name, url }: NewScript): OpenedScript {
  const { known, workspace } = workspaceOf(data, id);
  if (!NAME.test(name)) throw new Refused(400, `${JSON.stringify(name)} isn't a script name: use lowercase letters, digits and dashes, as in saved-views`);
  let address: URL;
  try { address = new URL(url); } catch { throw new Refused(400, `${JSON.stringify(url)} isn't an address: start it with http:// or https://`); }
  if (address.protocol !== "http:" && address.protocol !== "https:") throw new Refused(400, `${url} isn't a web address: start it with http:// or https://`);
  if (listScripts(workspace).some((one) => one.name === name)) throw new Refused(409, `${workspace.config.workspace.title} already has a script ${name}`);
  const file = join(workspace.scriptsDir, `${name}.reel.ts`);
  mkdirSync(dirname(file), { recursive: true });
  try { writeFileSync(file, starter(address.href, workspace.config.workspace.title), { flag: "wx" }); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "EEXIST") throw new Refused(409, `${workspace.config.workspace.title} already has a script ${name}`);
    throw error;
  }
  return { workspace: id, slug: localSlug(known), name };
}

/** Opens a script by its full path (decision 005): its workspace is remembered, as `compose` does. */
export function openScript(data: string, path: string): OpenedScript {
  const file = path.startsWith("~/") ? join(homedir(), path.slice(2)) : path;
  if (!isAbsolute(file)) throw new Refused(400, `${path} isn't a full path: start it with / or ~/`);
  let found;
  try { found = findScript(file); } catch (error) { throw new Refused(400, (error as Error).message); }
  const known = rememberWorkspace(data, found.workspace);
  return { workspace: known.id, slug: localSlug(known), name: found.script.name };
}

/** The scripts and reels of one workspace, or of every workspace whose folder is still there (GH-154 decision 002). */
export async function reels(data: string, id: string | undefined, onSave: Pick<OnSave, "isOn" | "failure">): Promise<ScriptsView[]> {
  if (id) return [await scripts(data, id, onSave)];
  const all = await Promise.all(knownWorkspaces(data).map((known) => scripts(data, known.id, onSave)
    .catch((error: Error) => { if (error instanceof Refused) return undefined; throw error; })));
  return all.filter((one) => one !== undefined);
}

/** A script's reel folder in the project's output folder (GH-155 decision 001). */
export function reelFolderOf(data: string, id: string, name: string) {
  const { known, workspace } = workspaceOf(data, id);
  return { known, dir: reelFolder(workspace, scriptOf(workspace, name)) };
}

export function reelView(data: string, id: string, name: string, run?: string): ReelView {
  if (run) {
    const version = versionReel(data, id, name, run);
    const reel = reelOf(version.dir, version.runDir)!;
    return { ...reel, ...(reel.steps.some(({ picture }) => picture) ? { run } : {}) };
  }
  const { known, dir } = reelFolderOf(data, id, name);
  const sha256 = counts(dir)?.script;
  const made = sha256 ? madeBy(trackedRuns(data, id), name, sha256) : undefined;
  const reel = reelOf(dir, made?.tracked.dir);
  if (!reel) throw new Refused(404, `${name} has no reel yet`);
  return { ...reel, ...(made && reel.steps.some(({ picture }) => picture) ? { run: `${localSlug(known)}/${made.tracked.number}` } : {}) };
}

export function reelFileOf(data: string, id: string, name: string, path: string, run?: string): string {
  const file = reelFile(run ? versionReel(data, id, name, run).dir : reelFolderOf(data, id, name).dir, path);
  if (!file) throw new Refused(404, `${name}'s reel has no ${path}`);
  return file;
}

export function checkReel(data: string, id: string, name: string): ReelCheck {
  const { errors, differences } = verifyReel(reelFolderOf(data, id, name).dir);
  return { errors, differences };
}
