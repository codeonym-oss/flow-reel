// How the Reels page groups the reels (GH-154): the ones that need you first, then the others, newest first, then the
// scripts without a reel yet. A reel's state says only facts (story decision 004).
import type { ScriptsView, ScriptView } from "../../src/studio/api.ts";
import { isGoing } from "./data.ts";

export interface ReelItem { workspace: ScriptsView["workspace"]; script: ScriptView; why?: { failed: string } | "changed" }
export interface Grouped { needYou: ReelItem[]; others: ReelItem[]; noReel: ReelItem[] }

const latest = ({ script }: ReelItem) => Math.max(Date.parse(script.runs[0]?.startedAt ?? "") || 0, Date.parse(script.reel?.at ?? "") || 0);

export function groupReels(views: ScriptsView[]): Grouped {
  const grouped: Grouped = { needYou: [], others: [], noReel: [] };
  for (const { workspace, scripts } of views) {
    for (const script of scripts) {
      // A check says nothing of a reel's own runs; GH-169 gives checks their meaning.
      const last = script.runs.find((run) => !run.kind);
      if (last?.state === "failed") grouped.needYou.push({ workspace, script, why: { failed: last.why?.split("\n")[0] ?? "it failed" } });
      else if (script.reel?.changed && !(last && isGoing(last))) grouped.needYou.push({ workspace, script, why: "changed" });
      else (script.reel ? grouped.others : grouped.noReel).push({ workspace, script });
    }
  }
  const newest = (a: ReelItem, b: ReelItem) => latest(b) - latest(a);
  grouped.needYou.sort(newest);
  grouped.others.sort(newest);
  grouped.noReel.sort((a, b) => a.script.name.localeCompare(b.script.name));
  return grouped;
}
