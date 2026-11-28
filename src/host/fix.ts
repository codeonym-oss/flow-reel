// A fix to try for a step that failed in the app (GH-171, story decision 004): what the page showed, against the
// script's last good run, its reel. Proposed, never applied: flow-reel never edits a script.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { EventLog } from "../composer/schema/events.ts";
import type { FailedPage } from "../composer/schema/failed.ts";
import type { Fix } from "../studio/api.ts";
import { failedPage } from "./results.ts";
import { readRunIn } from "./run-folder.ts";

/** The name a locator looked for: `getByRole('button', { name: 'Save view' })` → `Save view`. */
export const nameIn = (target: string): string | undefined =>
  target.match(/name: '((?:[^'\\]|\\.)*)'/)?.[1]?.replace(/\\(.)/g, "$1") ??
  target.match(/name: "((?:[^"\\]|\\.)*)"/)?.[1]?.replace(/\\(.)/g, "$1");

/** Edit distance between two names, ignoring case. */
function distance(a: string, b: string): number {
  [a, b] = [a.toLowerCase(), b.toLowerCase()];
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length]!;
}

type Box = FailedPage["elements"][number]["box"];
const inside = ([x, y]: [number, number], box: Box) => x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + box.height;

/** Where the reel's run acted on `target`: the middle of its box. */
function actedAt(reel: string, target: string): [number, number] | undefined {
  const file = join(reel, "events.json");
  if (!existsSync(file)) return undefined;
  const { events } = JSON.parse(readFileSync(file, "utf8")) as EventLog;
  for (const event of events.toReversed()) {
    if ((event.type === "click" || event.type === "type") && event.target === target && event.bounds) {
      const { x, y, width, height } = event.bounds;
      return [x + width / 2, y + height / 2];
    }
  }
  return undefined;
}

/** The line with `was` as a quoted string replaced by `now`, in the same quotes; undefined when it isn't there. */
function replaced(line: string, was: string, now: string): string | undefined {
  for (const quote of ["'", '"', "`"]) {
    const at = line.indexOf(`${quote}${was}${quote}`);
    if (at >= 0) return `${line.slice(0, at)}${quote}${now}${quote}${line.slice(at + was.length + 2)}`;
  }
  return undefined;
}

/** A fix to try for a run that failed at a step, or undefined when there is none to propose. */
export function fixFor(runDir: string): Fix | undefined {
  const failed = failedPage(runDir)?.page;
  const run = readRunIn(runDir);
  if (!failed?.target || !failed.step?.line || !run) return undefined;
  const was = nameIn(failed.target);
  if (was === undefined) return undefined;
  const named = failed.elements.filter(({ name }) => name && name !== was);
  const at = actedAt(run.request.reel, failed.target);
  const placed = at && named.find(({ box }) => inside(at, box));
  const nearest = named.map((element) => ({ element, d: distance(element.name, was) })).sort((a, b) => a.d - b.d)[0];
  const near = nearest && nearest.d <= Math.max(2, Math.ceil(was.length / 2)) ? nearest.element : undefined;
  const found = placed ?? near;
  if (!found) return undefined;
  const lines = readFileSync(join(runDir, "scripts", failed.script), "utf8").split("\n");
  const before = lines[failed.step.line - 1];
  if (before === undefined) return undefined;
  const after = replaced(before, was, found.name);
  const comment = failed.step.comment?.toLowerCase().includes(was.toLowerCase());
  return { script: failed.script, line: failed.step.line, before, ...(after ? { after } : {}), was, now: found.name,
    by: placed ? "place" : "name", ...(comment ? { comment: true } : {}) };
}

const VERDICT_FILE = "verdict.json";

/** The person said a failed check is a bug in the app: its reel is still right (story decision 004). */
export function markAppBug(runDir: string, now = new Date()): void {
  writeFileSync(join(runDir, VERDICT_FILE), `${JSON.stringify({ version: 1, appBug: true, at: now.toISOString() })}\n`);
}

export const isAppBug = (runDir: string): boolean => existsSync(join(runDir, VERDICT_FILE));
