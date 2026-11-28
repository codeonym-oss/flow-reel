// Checks on a schedule (GH-172, story decisions 005 and 006): while the studio runs, it checks the reels of each workspace
// that turned them on in its flow-reel.json, each night or each Monday; off by default. A reel whose app doesn't answer is skipped; a time missed
// while the studio was closed is not caught up.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { knownWorkspaces, workspaceDir } from "../host/data.ts";
import { writeDurable } from "../host/files.ts";
import { CHECKS, type Checks, readConfig } from "../workspace/config.ts";
import { listScripts, reelFolder, workspaceAt } from "../workspace/workspace.ts";
import type { ScheduledChecks } from "./api.ts";

const FILE = "checks.json";
const MONDAY = 1;

/** The slot `now` falls in, as `YYYY-MM-DD HH:MM` local time, or undefined when the schedule isn't due this minute. */
export function slotOf({ every, at }: Checks, now: Date): string | undefined {
  if (every === "never") return undefined;
  if (every === "week" && now.getDay() !== MONDAY) return undefined;
  const pad = (n: number) => String(n).padStart(2, "0");
  const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
  return hhmm === at ? `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${at}` : undefined;
}

/** The app's address in a script's source: its `url` option, when it is written as text. */
export const appUrl = (source: string): string | undefined => source.match(/\burl:\s*(["'`])(https?:\/\/[^"'`\s]+)\1/)?.[2];

/** Whether something answers at `url`: any HTTP answer counts. */
export async function answers(url: string, timeoutMs = 5000): Promise<boolean> {
  try { await fetch(url, { signal: AbortSignal.timeout(timeoutMs), redirect: "manual" }); return true; }
  catch { return false; }
}

export function readScheduled(data: string, id: string): ScheduledChecks | undefined {
  try {
    const read = JSON.parse(readFileSync(join(workspaceDir(data, id), FILE), "utf8")) as ScheduledChecks;
    return read.version === 1 ? read : undefined;
  } catch { return undefined; }
}

/** Checks one workspace's reels now: starts a check of each whose app answers, and keeps what it started and skipped. */
export async function checkWorkspace(data: string, id: string, root: string, start: (file: string) => Promise<{ id: string }>,
  ask = answers, now = new Date()): Promise<ScheduledChecks> {
  const found = readConfig(root);
  if (found?.kind !== "config") throw new Error(`${root} holds no workspace`);
  const workspace = workspaceAt(root, found.config);
  const done: ScheduledChecks = { version: 1, at: now.toISOString(), runs: [], skipped: [] };
  for (const script of listScripts(workspace).filter((one) => existsSync(reelFolder(workspace, one)))) {
    const url = appUrl(readFileSync(script.file, "utf8"));
    if (url && !await ask(url)) { done.skipped.push({ script: script.name, why: `${url} didn't answer` }); continue; }
    try { done.runs.push({ script: script.name, run: (await start(script.file)).id }); }
    catch (error) { done.skipped.push({ script: script.name, why: (error as Error).message.split("\n")[0]! }); }
  }
  mkdirSync(workspaceDir(data, id), { recursive: true });
  writeDurable(join(workspaceDir(data, id), FILE), `${JSON.stringify(done, null, 2)}\n`);
  return done;
}

/** Looks every half minute whether a workspace's checks are due; stops with the studio. */
export function scheduleChecks(data: string, start: (file: string) => Promise<{ id: string }>, clock = () => new Date()): { stop(): void } {
  const fired = new Map<string, string>();
  const tick = async () => {
    const now = clock();
    for (const known of knownWorkspaces(data)) {
      const root = known.roots.find((one) => { try { const c = readConfig(one); return c?.kind === "config" && c.config.workspace.id === known.id; } catch { return false; } });
      if (!root) continue;
      const found = readConfig(root);
      if (found?.kind !== "config") continue;
      const slot = slotOf({ ...CHECKS, ...found.config.checks }, now);
      if (!slot || fired.get(known.id) === slot) continue;
      fired.set(known.id, slot);
      await checkWorkspace(data, known.id, root, start).catch((error) => console.warn(`flow-reel: the scheduled checks of ${known.slug} failed: ${(error as Error).message}`));
    }
  };
  const timer = setInterval(() => { void tick(); }, 30_000);
  timer.unref();
  return { stop: () => clearInterval(timer) };
}
