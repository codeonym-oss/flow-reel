// How the Reels page groups the reels (GH-154): the ones that need you first, then the others, newest first, then the
// scripts without a reel yet. A reel's state says only facts, worked out from its script and its checks (GH-167
// decision 002).
import type { RunView, ScriptsView, ScriptView } from "../../src/studio/api.ts";
import { isGoing } from "./data.ts";

/** How long a reel stays current without a check that worked (GH-167 decision 002; a setting with GH-111). */
export const CURRENT_FOR_MS = 7 * 86_400_000;

/**
 * Why a reel needs a person: its last compose failed, its script changed, or its app changed (its last check after the
 * reel failed). Or, when it doesn't: current, or not checked.
 */
export type Why = { failed: string } | "changed" | { app: string; check: RunView } | "current" | "unchecked";

export interface ReelItem { workspace: ScriptsView["workspace"]; script: ScriptView; why?: Why }
export interface Grouped { needYou: ReelItem[]; others: ReelItem[]; noReel: ReelItem[] }

const firstLine = (text: string | undefined, or: string) => text?.split("\n")[0] ?? or;

/** A script's state; undefined for a script with no reel and no failed compose. */
export function stateOf(script: ScriptView, now = Date.now()): Why | undefined {
  const last = script.runs[0];
  if (last?.state === "failed") return { failed: firstLine(last.why, "it failed") };
  const { reel, check } = script;
  if (!reel) return undefined;
  if (reel.changed && !(last && isGoing(last))) return "changed";
  if (reel.changed) return undefined;
  // A failed check the person called a bug in the app says nothing against the reel (GH-171).
  const after = check && !check.appBug && Date.parse(check.startedAt) > Date.parse(reel.at) ? check : undefined;
  if (after?.state === "failed") return { app: firstLine(after.why, "a step didn't work"), check: after };
  const worked = after?.state === "done" ? Date.parse(after.endedAt ?? after.startedAt) : Date.parse(reel.at);
  return now - worked <= CURRENT_FOR_MS ? "current" : "unchecked";
}

/** When the script's steps last worked in the app: at its last check that worked, or when its reel was made. */
export function checkedAt(script: ScriptView): string | undefined {
  const { reel, check } = script;
  if (check?.state === "done" && (!reel || Date.parse(check.startedAt) > Date.parse(reel.at))) return check.endedAt ?? check.startedAt;
  return reel?.at;
}

const needsYou = (why: Why | undefined) => why !== undefined && why !== "current" && why !== "unchecked";

const latest = ({ script }: ReelItem) => Math.max(Date.parse(script.runs[0]?.startedAt ?? "") || 0, Date.parse(script.reel?.at ?? "") || 0);

export function groupReels(views: ScriptsView[], now = Date.now()): Grouped {
  const grouped: Grouped = { needYou: [], others: [], noReel: [] };
  for (const { workspace, scripts } of views) {
    for (const script of scripts) {
      const why = stateOf(script, now);
      const item: ReelItem = { workspace, script, ...(why ? { why } : {}) };
      (needsYou(why) ? grouped.needYou : script.reel ? grouped.others : grouped.noReel).push(item);
    }
  }
  const newest = (a: ReelItem, b: ReelItem) => latest(b) - latest(a);
  grouped.needYou.sort(newest);
  grouped.others.sort(newest);
  grouped.noReel.sort((a, b) => a.script.name.localeCompare(b.script.name));
  return grouped;
}
