// The top bar's pill (GH-153 decision 002): the run going on in the chosen workspace, on every page, opening it.
import type { RunView } from "../../src/studio/api.ts";
import { Dot } from "@/components/studio";
import { took } from "./data.ts";
import { going } from "./shell.ts";

export function Pill({ runs, workspace }: { runs: RunView[]; workspace?: string }) {
  const now = going(runs, workspace);
  if (!now) return null;
  const { run, waiting } = now;
  const doing = run.waiting ? `waiting to ${run.waiting.phase}` : run.state === "held" ? "held" : run.phase ?? run.state;
  return (
    <a href={`/run/${run.id}`} title={`Open ${run.id}`}
      className="flex h-8 min-w-0 items-center gap-2 rounded-full border border-border bg-card pr-3 pl-2.5 text-xs text-muted-foreground transition-colors hover:border-ink-3 hover:text-foreground">
      <Dot tone={run.waiting || run.state === "queued" ? "wait" : run.state === "held" ? "now" : "live"} />
      <b className="truncate font-medium text-foreground">{run.script}</b>
      <span className="hidden whitespace-nowrap sm:inline">{doing}</span>
      <span className="hidden font-mono tabular sm:inline">{took((Date.now() - Date.parse(run.startedAt)) / 1000)}</span>
      {waiting > 0 && <span className="hidden whitespace-nowrap text-ink-3 md:inline">+{waiting} waiting</span>}
    </a>
  );
}
