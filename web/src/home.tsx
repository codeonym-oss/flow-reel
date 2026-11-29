// Home (GH-156): what needs the person, the reels made lately, what happened since they last looked, and, folded, how the
// reels are doing. `/` opens it.
import { useEffect, useState } from "preact/hooks";
import type { CleanPreview, Cleaned, RunView, ScriptsView, Seen, StartedRun, WorkspaceView } from "../../src/studio/api.ts";
import { label, send, shown, size, took, when } from "./data.ts";
import { groupReels } from "./reels.ts";
import { type Need, checkSummary, checkWords, happened, needs, trends } from "./home.ts";
import { Card } from "./reels.tsx";

const SHOWN = 3;

export interface Lists { reels?: ScriptsView[]; runs?: RunView[]; workspaces?: WorkspaceView[]; refresh: () => void }

export function Home({ lists, project, toast }: { lists: Lists; project: string; toast: (text: string) => void }) {
  const [seen, setSeen] = useState<Seen>();
  useEffect(() => { send<Seen>("/api/seen", {}).then(setSeen, () => setSeen({})); }, []);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const reels = lists.reels ?? [];
  const runs = (lists.runs ?? []).filter((run) => !project || run.workspace === project);
  const workspaces = (lists.workspaces ?? []).filter(({ id }) => !project || id === project);
  const all = needs(reels, runs, workspaces);
  const titles = new Map((lists.workspaces ?? []).map(({ id, title }) => [id, title]));
  const many = workspaces.length > 1;
  const compose = async (workspace: string, name: string) => {
    setBusy(true);
    try { toast(`${(await send<StartedRun>("/api/runs", { workspace, name })).id} started.`); } catch (error) { toast((error as Error).message); }
    setBusy(false);
    lists.refresh();
  };
  const { others, needYou } = groupReels(reels);
  const made = [...needYou, ...others].filter(({ script }) => script.reel)
    .sort((a, b) => Date.parse(b.script.reel!.at) - Date.parse(a.script.reel!.at)).slice(0, 4);
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">Home</h1>
        {lists.runs && <span class="sub">{all.length ? `${all.length} need${all.length === 1 ? "s" : ""} you` : "Nothing needs you"}</span>}
      </div>
      {all.length > 0 && <div class="card needs">
        <h2>Needs you</h2>
        {all.slice(0, open ? all.length : SHOWN).map((need) => <NeedRow key={keyOf(need)} need={need} many={many} titles={titles} busy={busy}
          compose={compose} toast={toast} refresh={lists.refresh} />)}
        {all.length > SHOWN && <button class="btn sm more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? "Show fewer" : `${all.length - SHOWN} more`}</button>}
      </div>}
      {made.length > 0 && <div class="group"><h2>Made lately</h2><div class="reel-grid">
        {made.map((item) => <Card key={`${item.workspace.id}/${item.script.name}`} item={item} many={many} busy={busy}
          compose={() => compose(item.workspace.id, item.script.name)} />)}
      </div></div>}
      {workspaces.some(({ checked }) => checked) && <div class="card checks"><h2>Last checks</h2>
        {workspaces.flatMap((workspace) => {
          const summary = checkSummary(workspace, runs);
          return summary ? [<p class="small" key={workspace.id}>{many && <b>{workspace.title}: </b>}<span class="faint">{when(summary.at)} · </span>{checkWords(summary)}</p>] : [];
        })}
      </div>}
      <Happened runs={runs} seen={seen} titles={titles} many={many} />
      <Doing reels={reels} runs={runs} />
    </section>
  );
}

const keyOf = (need: Need) => need.kind === "clean" ? `clean ${need.workspace.id}` : need.kind === "stopped" || need.kind === "held" ? `${need.kind} ${need.run.id}`
  : `${need.kind} ${need.item.workspace.id}/${need.item.script.name}`;

function NeedRow({ need, many, titles, busy, compose, toast, refresh }: {
  need: Need; many: boolean; titles: Map<string, string>; busy: boolean; compose: (workspace: string, name: string) => void;
  toast: (text: string) => void; refresh: () => void;
}) {
  const [working, setWorking] = useState(false);
  const resume = async (run: RunView) => {
    setWorking(true);
    try { await send<StartedRun>("/api/runs/resume", { run: run.id }); toast(`${run.id} goes on.`); refresh(); } catch (error) { toast((error as Error).message); }
    setWorking(false);
  };
  const where = (workspace: string) => many ? <span class="faint small"> · {titles.get(workspace)}</span> : null;
  if (need.kind === "clean") return <CleanRow workspace={need.workspace} toast={toast} refresh={refresh} />;
  if (need.kind === "held") {
    const { run } = need;
    return <div class="need"><span class="st held">Held</span>
      <span class="what"><a href={`/run/${run.id}`}>{run.id}</a> {run.script} waits for you{where(run.workspace)}</span>
      <a class="btn primary" href={`/run/${run.id}`}>Open</a></div>;
  }
  if (need.kind === "stopped") {
    const { run } = need;
    return <div class="need"><span class="st stopped">Stopped</span>
      <span class="what"><a href={`/run/${run.id}`}>{run.id}</a> {run.script} stopped {run.phase ? `while ${run.phase}ing` : ""}{where(run.workspace)}</span>
      <button class="btn sm primary" disabled={working} onClick={() => resume(run)}>Resume from {run.resume}</button></div>;
  }
  const { item } = need;
  const page = `/reels/${item.workspace.slug}/${item.script.name}`;
  if (need.kind === "failed") {
    const { run } = need;
    return <div class="need"><span class="st failed">Failed</span>
      <span class="what"><a href={page}>{item.script.name}</a>{where(item.workspace.id)}<span class="why clip" title={run.why}>{run.why?.split("\n")[0]}</span></span>
      {run.resume ? <button class="btn sm primary" disabled={working} onClick={() => resume(run)}>Resume from {run.resume}</button>
        : <a class="btn sm primary" href={`/run/${run.id}`}>See why</a>}</div>;
  }
  if (need.kind === "app") {
    const { run } = need;
    return <div class="need"><span class="st changed">App changed</span>
      <span class="what"><a href={page}>{item.script.name}</a>{where(item.workspace.id)}<span class="why clip" title={run.why}>{run.why?.split("\n")[0]}</span></span>
      <a class="btn sm primary" href={`/run/${run.id}`}>See why</a></div>;
  }
  return <div class="need"><span class="st changed">Changed</span>
    <span class="what"><a href={page}>{item.script.name}</a>{where(item.workspace.id)}<span class="faint small">its script changed since the reel</span></span>
    <button class="btn sm primary" disabled={busy} onClick={() => compose(item.workspace.id, item.script.name)}>Recompose</button></div>;
}

/** Clean: what would go, then a yes. */
function CleanRow({ workspace: w, toast, refresh }: { workspace: WorkspaceView; toast: (text: string) => void; refresh: () => void }) {
  const [asking, setAsking] = useState<CleanPreview | "busy">();
  const ask = async () => {
    setAsking("busy");
    try { setAsking(await (await fetch(`/api/clean?workspace=${encodeURIComponent(w.id)}`)).json() as CleanPreview); }
    catch { setAsking(undefined); toast("The studio doesn't answer."); }
  };
  const remove = async () => {
    setAsking("busy");
    try {
      const cleaned = await send<Cleaned>("/api/clean", { workspace: w.id });
      toast(cleaned.runs ? `Removed ${size(cleaned.bytes)} from ${w.title}. Its runs stay listed.` : `Nothing to remove from ${w.title}.`);
    } catch (error) { toast((error as Error).message); }
    setAsking(undefined);
    refresh();
  };
  return (
    <div class="need"><span class="st">Clean</span>
      <span class="what"><b>{w.title}</b><span class="faint small">{size(w.bytes)} of run files; history and reels stay</span></span>
      {asking === undefined || asking === "busy" ? <button class="btn sm" disabled={asking === "busy"} onClick={ask}>Clean</button>
        : asking.runs ? <span class="pair"><span class="small">Remove the files of {asking.runs === 1 ? "1 finished run" : `${asking.runs} finished runs`}?</span>
          <button class="btn sm danger" onClick={remove}>Remove {size(asking.bytes)}</button>
          <button class="btn sm" onClick={() => setAsking(undefined)}>Keep</button></span>
        : <span class="pair"><span class="small">Nothing to remove: the runs with files can still go on.</span>
          <button class="btn sm" onClick={() => setAsking(undefined)}>OK</button></span>}
    </div>
  );
}

function Happened({ runs, seen, titles, many }: { runs: RunView[]; seen?: Seen; titles: Map<string, string>; many: boolean }) {
  if (!seen) return null;
  const list = happened(runs, seen.home);
  const fresh = list.filter(({ fresh }) => fresh).length;
  return (
    <div class="card happened">
      <div class="hd"><h2>What happened</h2>{fresh > 0 && <span class="sub">{fresh} new since you last looked</span>}<span class="sp" /><a class="small" href="/runs">Every run</a></div>
      {!list.length && <p class="faint small">No runs yet: ask your agent for a reel, or compose a script.</p>}
      {list.map(({ run, what, at, fresh }) => (
        <a class={`row ${fresh ? "fresh" : ""}`} key={`${run.workspace}/${run.id} ${what}`} href={`/run/${run.id}`}>
          {fresh && <i class="dot" aria-label="new" />}
          <span class="mono">{run.id}</span><span>{run.script}{many && <span class="faint small"> · {titles.get(run.workspace)}</span>}</span>
          {what === "started" ? <span class="faint small">started{run.from ? ` from the ${run.from === "save" ? "save" : run.from}` : ""}</span>
            : <span class={`st ${shown(run)}`}>{label(run)}</span>}
          <span class="sp" /><span class="faint mono">{when(at)}</span>
        </a>
      ))}
    </div>
  );
}

/** Folded: the reels' states, runs per day and the median time to a reel, over 14 days. */
function Doing({ reels, runs }: { reels: ScriptsView[]; runs: RunView[] }) {
  const t = trends(reels, runs);
  const most = Math.max(1, ...t.perDay);
  return (
    <details class="fold">
      <summary>How the reels are doing <span class="faint small">the last 14 days</span></summary>
      <div class="doing">
        <div class="facts">
          <span><b class="mono">{t.others}</b> fine</span><span><b class="mono">{t.needYou}</b> need you</span><span><b class="mono">{t.noReel}</b> no reel yet</span>
          <span>median time to a reel <b class="mono">{t.medianSeconds === undefined ? "none yet" : took(t.medianSeconds)}</b></span>
        </div>
        <div class="days" role="img" aria-label={`Runs per day over 14 days, today last: ${t.perDay.join(", ")}`}>
          {t.perDay.map((n, i) => <i key={i} style={{ height: `${n / most * 100}%` }} title={`${n} run${n === 1 ? "" : "s"}`} />)}
        </div>
      </div>
    </details>
  );
}
