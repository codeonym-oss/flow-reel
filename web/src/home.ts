// What Home shows (GH-156), apart from how: what needs the person (decision 001), what happened since they last looked,
// and the one thing to do for each cause.
import type { RunView, ScriptsView, WorkspaceView } from "../../src/studio/api.ts";
import { isGoing } from "./data.ts";
import { type ReelItem, groupReels } from "./reels.ts";

/** A project's runs' files from this size on are worth cleaning. */
export const CLEAN_BYTES = 1024 ** 3;

export type Need =
  | { kind: "held"; run: RunView }
  | { kind: "failed"; item: ReelItem; run: RunView }
  | { kind: "stopped"; run: RunView }
  | { kind: "changed"; item: ReelItem }
  | { kind: "app"; item: ReelItem; run: RunView }
  | { kind: "clean"; workspace: WorkspaceView };

/** Most urgent first: held runs, which wait for a person (GH-221), failed runs, runs that stopped and can go on, changed scripts, apps that changed, then projects to clean. */
export function needs(reels: ScriptsView[], runs: RunView[], workspaces: WorkspaceView[]): Need[] {
  const { needYou } = groupReels(reels);
  const failed = needYou.flatMap((item): Need[] => typeof item.why === "object" && "failed" in item.why ? [{ kind: "failed", item, run: item.script.runs[0]! }] : []);
  const newest = new Map<string, RunView>();
  for (const run of runs.filter((one) => !one.kind).sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt))) {
    if (!newest.has(`${run.workspace}/${run.script}`)) newest.set(`${run.workspace}/${run.script}`, run);
  }
  const stopped = [...newest.values()].filter((run) => run.state === "stopped" && run.resume).map((run): Need => ({ kind: "stopped", run }));
  const changed = needYou.flatMap((item): Need[] => item.why === "changed" ? [{ kind: "changed", item }] : []);
  const app = needYou.flatMap((item): Need[] => typeof item.why === "object" && "app" in item.why ? [{ kind: "app", item, run: item.why.check }] : []);
  const clean = workspaces.filter(({ bytes, missing }) => !missing && bytes >= CLEAN_BYTES).map((workspace): Need => ({ kind: "clean", workspace }));
  const held = runs.filter((run) => run.state === "held").map((run): Need => ({ kind: "held", run }));
  return [...held, ...failed, ...stopped, ...changed, ...app, ...clean];
}

export interface Happening { run: RunView; what: "started" | "ended"; at: string; fresh: boolean }

/** Runs' starts and ends, newest first; fresh when after `seen`. */
export function happened(runs: RunView[], seen: string | undefined, most = 12): Happening[] {
  const all = runs.flatMap((run): Omit<Happening, "fresh">[] => [{ run, what: "started", at: run.startedAt },
    ...(run.endedAt && !isGoing(run) ? [{ run, what: "ended" as const, at: run.endedAt }] : [])]);
  return all.sort((a, b) => Date.parse(b.at) - Date.parse(a.at)).slice(0, most)
    .map((one) => ({ ...one, fresh: seen !== undefined && Date.parse(one.at) > Date.parse(seen) }));
}

/** What a workspace's last scheduled checks found (GH-172): how many are still going, worked, failed, and were skipped. */
export function checkSummary({ checked }: WorkspaceView, runs: RunView[]): { at: string; going: number; worked: number; failed: string[]; skipped: string[] } | undefined {
  if (!checked) return undefined;
  const byId = new Map(runs.map((run) => [run.id, run]));
  const states = checked.runs.map(({ script, run }) => ({ script, run: byId.get(run) }));
  return { at: checked.at, going: states.filter(({ run }) => run && isGoing(run)).length,
    worked: states.filter(({ run }) => run?.state === "done").length,
    failed: states.filter(({ run }) => run?.state === "failed" && !run.appBug).map(({ script }) => script),
    skipped: checked.skipped.map(({ script }) => script) };
}

/** The summary in words: "14 of 15 still work, invite-team doesn't". */
export function checkWords({ going, worked, failed, skipped }: NonNullable<ReturnType<typeof checkSummary>>): string {
  const checked = worked + failed.length;
  const parts = [checked ? `${worked} of ${checked} still work${failed.length ? `, ${failed.join(", ")} ${failed.length === 1 ? "doesn't" : "don't"}` : ""}` : "",
    going ? `${going} still checking` : "", skipped.length ? `skipped ${skipped.join(", ")}: the app didn't answer` : ""];
  return parts.filter(Boolean).join(" · ") || "nothing to check";
}

/** Why something failed, without what is particular to one step, so that one cause reads as one. */
export function causeOf(why: string): string {
  const gone = /net::ERR_(?:CONNECTION_\w+|NAME_NOT_RESOLVED|ADDRESS_UNREACHABLE)\b(?: at (\S+))?/.exec(why);
  if (gone) {
    let at = gone[1];
    try { if (at) at = new URL(at).origin; } catch { /* shown as it was said */ }
    return `The app didn't answer${at ? ` at ${at}` : ""}`;
  }
  return why.split("\n")[0]!.replace(/^step \d+ \(".*?"\) failed: /, "");
}

export interface NeedGroup { key: string; kind: Need["kind"]; workspace: string; cause: string; needs: Need[] }

const workspaceOfNeed = (need: Need) => need.kind === "clean" ? need.workspace.id : "item" in need ? need.item.workspace.id : need.run.workspace;
const causeOfNeed = (need: Need): string => need.kind === "app" || need.kind === "failed" ? causeOf(need.run.why ?? "It failed")
  : need.kind === "changed" ? "The script changed since the reel" : need.kind === "clean" ? "Run files to clean" : need.kind === "held" ? "Waits for you" : "Stopped, and can go on";

/** What needs you, one entry for each thing to do: fifteen reels whose app didn't answer are one. A held run is always its own. */
export function groupNeeds(all: Need[]): NeedGroup[] {
  const groups = new Map<string, NeedGroup>();
  for (const need of all) {
    const workspace = workspaceOfNeed(need), cause = causeOfNeed(need);
    const key = [need.kind, workspace, cause, ...(need.kind === "held" || need.kind === "stopped" ? [need.run.id] : [])].join("\n");
    const group = groups.get(key);
    if (group) group.needs.push(need); else groups.set(key, { key, kind: need.kind, workspace, cause, needs: [need] });
  }
  return [...groups.values()];
}
