// The Runs page (GH-157): the run going on now, with its picture and Cancel; the runs waiting their turn; every run that
// ended, by how it ended and how it was started; and, folded, today's turns at heavy work and where a run's time goes.
import { useEffect, useMemo, useRef, useState } from "preact/hooks";
import type { RunView, TurnView, WorkspaceView } from "../../src/studio/api.ts";
import { isGoing, label, shown, size, took, usePolled, when } from "./data.ts";
import { useProject } from "./project.ts";
import { navigate } from "./route.ts";
import { Actions, Phases, Stage, stepsOf, targetOf, useRunSocket } from "./run.tsx";
import { ENDINGS, type Ending, history, timeSpent } from "./runs.ts";
import { going } from "./shell.ts";

/** How many phases a run has: a check has one (GH-168). */
const phases = (run: RunView) => (run.kind === "check" ? 1 : 5);
const FROM: Record<NonNullable<RunView["from"]>, string> = { terminal: "terminal", studio: "studio", save: "on save", schedule: "schedule" };
const DOING: Record<string, string> = { record: "Recording", voice: "Voicing", plan: "Planning", render: "Rendering", publish: "Publishing" };
const midnight = () => { const day = new Date(); day.setHours(0, 0, 0, 0); return day.getTime(); };

export function Runs({ toast }: { toast: (text: string) => void }) {
  const project = useProject();
  const list = usePolled<WorkspaceView[]>("/api/workspaces");
  const all = usePolled<RunView[]>("/api/runs");
  const runs = (all.data ?? []).filter((run) => !project || run.workspace === project);
  const workspaces = (list.data ?? []).filter(({ id }) => !project || id === project);
  const titles = new Map((list.data ?? []).map(({ id, title }) => [id, title]));
  const now = going(runs);
  const waiting = runs.filter((run) => run !== now?.run && isGoing(run)).sort((a, b) => Date.parse(a.startedAt) - Date.parse(b.startedAt));
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">Runs</h1>
        {all.data && <span class="sub">{now ? `1 going on${waiting.length ? `, ${waiting.length} waiting` : ""}` : "none going on"} · {history(runs, "all").length} ended</span>}
        <span class="sp" />
        <span class="faint note">Runs started in a terminal, by an agent or on save show up here as they start.</span>
      </div>
      {all.error && !all.data && <div class="problem" role="alert">{all.error}</div>}
      {now && <Now key={now.run.id} id={now.run.id} toast={toast} />}
      {waiting.length > 0 && <div class="card waitlist">
        <span class="label">Waiting their turn</span>
        {waiting.map((run) => (
          <a class="row" key={run.id} href={`/run/${run.id}`}>
            <span class="mono">{run.id}</span><span>{run.script}</span><span class={`st ${shown(run)}`}>{label(run)}</span>
            <span class="sp" /><span class="faint mono">{when(run.startedAt)}</span>
          </a>))}
      </div>}
      <History runs={runs} titles={titles} many={!project} />
      <Trends workspaces={workspaces} project={project} />
    </section>
  );
}

/** The run going on: what the run's own page shows at the top, with Cancel. */
function Now({ id, toast }: { id: string; toast: (text: string) => void }) {
  const { run, entries, live, pictures, cancel } = useRunSocket(id);
  if (!run) return null;
  return (
    <div class="card now">
      <div class="hd">
        <h2><a href={`/run/${run.id}`}>{run.id}</a></h2>
        <span class="sub">{run.script}{run.phase ? ` · ${DOING[run.phase] ?? run.phase}` : ""}</span>
        <span class="sp" />
        <a class="btn" href={`/run/${run.id}`}>Watch</a>
        <Actions run={run} cancel={cancel} toast={toast} />
      </div>
      <div class="under">
        <Stage run={run} steps={stepsOf(entries, run).length} pictures={live ? pictures : undefined} target={targetOf(entries)} />
        <Phases run={run} />
      </div>
    </div>
  );
}

function History({ runs, titles, many }: { runs: RunView[]; titles: Map<string, string>; many: boolean }) {
  const [ending, setEnding] = useState<Ending>("all");
  const rows = history(runs, ending);
  const open = (run: RunView) => `/run/${run.id}`;
  return <>
    <div class="hd">
      <h2>History</h2><span class="sp" />
      <div class="chips" role="group" aria-label="How it ended">
        {(Object.keys(ENDINGS) as Ending[]).map((one) => <button class="fchip" aria-pressed={one === ending} onClick={() => setEnding(one)}>{ENDINGS[one]}</button>)}
      </div>
    </div>
    <div class="scrollx">
      <table class="tbl">
        <thead><tr><th>Run</th><th>Script</th><th>How it ended</th><th>Phases</th><th>Started</th><th>Took</th><th>Files</th></tr></thead>
        <tbody>
          {rows.map((run) => (
            <tr class="click" key={`${run.workspace}/${run.id}`} onClick={(event) => { if (!(event.target as Element).closest("a")) navigate(open(run)); }}>
              <td class="mono"><a href={open(run)}>{run.id}</a></td>
              <td>{run.script}{run.kind === "check" && <span class="faint small"> · check</span>}{many && <div class="faint small">{titles.get(run.workspace)}</div>}</td>
              <td><span class={`st ${shown(run)}`}>{label(run)}{run.phase && run.state !== "done" ? ` · in ${run.phase}` : ""}</span>
                {run.why && <div class={`clip ${run.state === "failed" ? "why" : "faint mono xs"}`} title={run.why}>{run.why.split("\n")[0]}</div>}
                {run.lost && <div class="faint mono xs">can't go on: {run.lost}</div>}</td>
              <td><span class="phases" aria-label={`${run.finished} of ${phases(run)} phases`}>
                {Array.from({ length: phases(run) }, (_, i) => <i class={i < run.finished ? "d" : i === run.finished && run.state === "failed" ? "x" : ""} />)}
              </span></td>
              <td><span class="mono">{when(run.startedAt)}</span>{run.from && <div class="faint xs">from the {FROM[run.from]}</div>}</td>
              <td class="mono">{run.endedAt ? took((Date.parse(run.endedAt) - Date.parse(run.startedAt)) / 1000) : ""}</td>
              <td class="mono">{run.files ? size(run.bytes) : <span class="faint xs">removed</span>}</td>
            </tr>
          ))}
          {!rows.length && <tr><td colSpan={7} class="faint">{runs.length ? "No run ended this way." : "No runs yet: make a reel from Reels, or with flow-reel compose."}</td></tr>}
        </tbody>
      </table>
    </div>
  </>;
}

/** Folded: today's turns at heavy work, and how long each heavy phase takes and waits. */
function Trends({ workspaces, project }: { workspaces: WorkspaceView[]; project: string }) {
  const since = useMemo(() => new Date(midnight()).toISOString(), []);
  const { data } = usePolled<TurnView[]>(`/api/today?since=${encodeURIComponent(since)}`);
  const turns = data?.filter((turn) => !project || turn.workspace === project);
  const spent = timeSpent(turns ?? []);
  return (
    <details class="fold">
      <summary>Trends <span class="faint small">today's heavy work, and where a run's time goes</span></summary>
      <Today workspaces={workspaces} turns={turns} />
      {spent.length > 0 && <table class="tbl spent">
        <thead><tr><th>Phase</th><th>Turns today</th><th>One takes</th><th>Waited for it</th></tr></thead>
        <tbody>{spent.map((one) => <tr key={one.phase}><td>{DOING[one.phase] ?? one.phase}</td><td class="mono">{one.turns}</td>
          <td class="mono">{took(one.seconds)}</td><td class="mono">{one.waited ? took(one.waited) : "no wait"}</td></tr>)}</tbody>
      </table>}
    </details>
  );
}

/** Today: each workspace's turns at heavy work since midnight, on one line each, and all of them on the first. */
function Today({ workspaces, turns }: { workspaces: WorkspaceView[]; turns?: TurnView[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(900);
  useEffect(() => {
    const seen = new ResizeObserver(([entry]) => setWidth(Math.max(640, Math.floor(entry!.contentRect.width))));
    if (box.current) seen.observe(box.current);
    return () => seen.disconnect();
  }, []);
  const now = Date.now();
  const rows = [{ id: "", title: "Heavy work" }, ...workspaces.filter(({ id }) => turns?.some((turn) => turn.workspace === id))];
  const first = Math.min(now - 3600_000, ...(turns ?? []).map(({ from }) => Date.parse(from)));
  const start = Math.max(midnight(), Math.floor(first / 3600_000) * 3600_000);
  const end = Math.ceil((now + 1) / 3600_000) * 3600_000;
  const left = 150, right = 16, top = 22, height = 30;
  const x = (t: number) => left + (t - start) / (end - start) * (width - left - right);
  const hours: number[] = [];
  for (let t = start; t <= end; t += 3600_000) hours.push(t);
  const every = Math.ceil(48 / (x(start + 3600_000) - x(start)));
  const going = turns?.find((turn) => !turn.to && turn.kind === "turn");
  return (
    <div class="today">
      <div class="hd">
        <h3>Today</h3><span class="sub">turns at heavy work: recordings, renders and local voices, one at a time</span><span class="sp" />
        {going && <span class="faint mono">now: {going.run} {going.phase === "record" ? "records" : going.phase === "render" ? "renders" : "voices"}</span>}
      </div>
      <div class="scrollx" ref={box}>
        {turns && !turns.length ? <p class="faint small">No heavy work today yet.</p> :
          <svg width={width} height={top + rows.length * height + 4} role="img" aria-label="Today's turns at heavy work">
            {hours.map((t) => <g key={t}>
              <line x1={x(t)} x2={x(t)} y1={top - 4} y2={top + rows.length * height} stroke="var(--rule-2)" />
              {t < end && (t - start) / 3600_000 % every === 0 && <text x={x(t) + 3} y="12" class="tick">{new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })}</text>}
            </g>)}
            <line x1={x(now)} x2={x(now)} y1={top - 6} y2={top + rows.length * height} stroke="var(--now)" stroke-width="1.5" />
            {rows.map((row, i) => <g key={row.id}>
              <text x="0" y={top + i * height + 19} class={i ? "lane" : "lane first"}>{row.title}</text>
              <line x1={left} x2={width - right} y1={top + (i + 1) * height} y2={top + (i + 1) * height} stroke="var(--rule-2)" />
            </g>)}
            {(turns ?? []).flatMap((turn) => [0, rows.findIndex(({ id }) => id === turn.workspace)].filter((row) => row >= 0)
              .filter((row) => row > 0 || turn.kind === "turn").map((row) => {
                const a = x(Date.parse(turn.from)), b = x(turn.to ? Date.parse(turn.to) : now);
                const live = !turn.to;
                return <rect key={`${turn.run}${turn.phase}${turn.kind}${turn.from}${row}`} x={a} y={top + row * height + 8} width={Math.max(4, b - a)} height="14" rx="3"
                  class={`bar ${turn.kind} ${live ? "live" : ""} ${turn.state === "failed" ? "failed" : ""}`}>
                  <title>{`${turn.run}: ${turn.kind === "wait" ? `waited to ${turn.phase}` : turn.phase}, ${when(turn.from)}${turn.to ? ` to ${when(turn.to)}` : ", going on"}`}</title>
                </rect>;
              }))}
          </svg>}
      </div>
    </div>
  );
}
