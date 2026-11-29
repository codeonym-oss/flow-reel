// The top bar's pill (GH-153 decision 002): the run going on in the chosen project, on every page, opening it.
import type { RunView } from "../../src/studio/api.ts";
import { took } from "./data.ts";
import { going } from "./shell.ts";

export function Pill({ runs, workspace }: { runs: RunView[]; workspace?: string }) {
  const now = going(runs, workspace);
  if (!now) return null;
  const { run, waiting } = now;
  const doing = run.waiting ? `waiting to ${run.waiting.phase}` : run.state === "held" ? "held" : run.phase ?? run.state;
  return (
    <a class="pill" href={`/run/${run.id}`} title={`Open ${run.id}`}>
      <i class={run.waiting || run.state === "queued" ? "wait" : run.state === "held" ? "held" : "on"} aria-hidden="true" />
      <b>{run.script}</b><span>{doing}</span>
      <span class="mono">{took((Date.now() - Date.parse(run.startedAt)) / 1000)}</span>
      {waiting > 0 && <span class="faint">+{waiting} waiting</span>}
    </a>
  );
}
