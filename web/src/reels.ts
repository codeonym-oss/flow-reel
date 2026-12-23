// How the Reels page groups the reels (GH-154): the ones that need you first, then the others, newest first, then the
// scripts without a reel yet. A reel's state says only facts, worked out from its script and its checks (GH-167
// decision 002).
import type { RunView, ScriptsView, ScriptView } from "../../src/studio/api.ts";
import { groupBy, isGoing } from "./data.ts";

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

/** A reel's state in one word, for a filter: why it needs you, how current it is, or that there is none. */
export type StateKey = "failed" | "app" | "changed" | "current" | "unchecked" | "none";
export const STATES: Record<StateKey, string> = {
  failed: "Failed", app: "App changed", changed: "Script changed", current: "Current", unchecked: "Not checked lately", none: "No reel yet",
};
export const stateKey = ({ why, script }: ReelItem): StateKey =>
  typeof why === "object" ? "failed" in why ? "failed" : "app" : why ?? (script.reel ? "current" : "none");
export const NEED: readonly StateKey[] = ["failed", "app", "changed"];

export type SortKey = "newest" | "name" | "longest" | "checked";
export const SORTS: Record<SortKey, string> = { newest: "Newest first", name: "Name", longest: "Longest first", checked: "Checked longest ago" };
export type GroupKey = "state" | "workspace" | "folder" | "none";
export const GROUPS: Record<GroupKey, string> = { state: "State", workspace: "Workspace", folder: "Folder", none: "Nothing" };

export interface ReelFilter { text?: string; state?: string; sort?: SortKey }

const matches = (text: string, ...fields: string[]) => {
  const all = fields.join(" ").toLowerCase();
  return text.toLowerCase().split(/\s+/).filter(Boolean).every((word) => all.includes(word));
};

/** The reels a filter leaves, in its order; `state` is a state, or `need` for all that need you. */
export function filterReels(items: ReelItem[], { text = "", state, sort = "newest" }: ReelFilter): ReelItem[] {
  const checked = (item: ReelItem) => Date.parse(checkedAt(item.script) ?? "") || 0;
  const order: Record<SortKey, (a: ReelItem, b: ReelItem) => number> = {
    newest: (a, b) => latest(b) - latest(a),
    name: (a, b) => a.script.name.localeCompare(b.script.name),
    longest: (a, b) => (b.script.reel?.ms ?? 0) - (a.script.reel?.ms ?? 0),
    checked: (a, b) => checked(a) - checked(b),
  };
  return items.filter((item) => (!state || (state === "need" ? NEED.includes(stateKey(item)) : stateKey(item) === state))
    && matches(text, item.script.name, item.workspace.title)).sort(order[sort]);
}

/** The reels under headings: by state in the order a person cares, by workspace, or by the folder their scripts are in. */
export function groupItems(items: ReelItem[], by: GroupKey): { key: string; title: string; items: ReelItem[] }[] {
  if (by === "none") return items.length ? [{ key: "all", title: "", items }] : [];
  if (by === "state") return (Object.keys(STATES) as StateKey[]).map((key) => ({ key, title: STATES[key], items: items.filter((item) => stateKey(item) === key) }))
    .filter(({ items }) => items.length);
  if (by === "workspace") return groupBy(items, ({ workspace }) => workspace.id).map(({ key, items }) => ({ key, title: items[0]!.workspace.title, items }));
  return groupBy(items, ({ script }) => script.name.split("/").slice(0, -1).join("/")).map(({ key, items }) => ({ key: key || ".", title: key || "The scripts folder itself", items }));
}
