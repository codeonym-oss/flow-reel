// The Workspaces screen (GH-135): every workspace on this computer with its runs; its runs moved to Runs (GH-157).
import { useState } from "preact/hooks";
import type { CleanPreview, Cleaned, WorkspaceView } from "../../src/studio/api.ts";
import { label, send, shown, size, usePolled } from "./data.ts";
import { chooseProject } from "./project.ts";

export function Workspaces({ toast }: { toast: (text: string) => void }) {
  const list = usePolled<WorkspaceView[]>("/api/workspaces");
  const all = list.data ?? [];
  const most = Math.max(1, ...all.map(({ bytes }) => bytes));
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">Workspaces</h1>
        {list.data && <span class="sub">{all.length === 1 ? "1 project" : `${all.length} projects`} on this computer</span>}
        <span class="sp" />
        <span class="faint note">Runs started in a terminal or by an agent show up here as they start.</span>
      </div>
      {list.error && !list.data && <div class="problem" role="alert">{list.error}</div>}
      <div class="ws-grid">
        {all.map((workspace) => <Card key={workspace.id} workspace={workspace} most={most} toast={toast} refresh={list.refresh} />)}
      </div>
    </section>
  );
}

function Card({ workspace: w, most, toast, refresh }: { workspace: WorkspaceView; most: number; toast: (text: string) => void; refresh: () => void }) {
  const [asking, setAsking] = useState<CleanPreview | "busy">();
  const longest = Math.max(1, ...w.last.map(({ seconds }) => seconds));
  const latest = w.latest;
  const ask = async () => {
    setAsking("busy");
    try { setAsking(await (await fetch(`/api/clean?workspace=${w.id}`)).json() as CleanPreview); }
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
    <div class="card ws">
      <div class="row">
        <h3><a href="/reels" onClick={() => chooseProject(w.id)}>{w.title}</a></h3>
        {latest ? <span class={`st ${shown(latest)}`}>{label(latest)}</span> : <span class="faint small">no runs yet</span>}
      </div>
      <div class="path" title={w.root}>{w.missing ? <span class="why">folder gone: {w.root}</span> : w.root} · {w.slug}</div>
      <div class="strip" title="The last runs, oldest first; the height is how long each took" aria-hidden="true">
        {w.last.map(({ state, seconds }) => (
          <i class={state === "failed" ? "f" : state === "cancelled" ? "c" : state === "done" || state === "stopped" ? "" : "r"}
            style={{ height: `${Math.max(12, seconds / longest * 100)}%` }} />
        ))}
      </div>
      <div class="row muted small">
        <span>{w.missing ? "" : `${w.scripts === 1 ? "1 script" : `${w.scripts} scripts`} · `}{w.runs === 1 ? "1 run" : `${w.runs} runs`}</span>
        <span class="mono">{w.bytes ? `${size(w.bytes)} of run files` : "no run files"}</span>
      </div>
      <div class="disk" aria-hidden="true"><i style={{ width: `${w.bytes / most * 100}%` }} /></div>
      <div class="row">
        {asking === undefined || asking === "busy" ? <>
          <span class="faint small">History stays; reels stay.</span>
          <button class="btn sm" disabled={asking === "busy" || !w.bytes} onClick={ask}>Clean</button>
        </> : asking.runs ? <>
          <span class="small">Remove the files of {asking.runs === 1 ? "1 finished run" : `${asking.runs} finished runs`}?</span>
          <span class="pair"><button class="btn sm danger" onClick={remove}>Remove {size(asking.bytes)}</button>
            <button class="btn sm" onClick={() => setAsking(undefined)}>Keep</button></span>
        </> : <>
          <span class="small">Nothing to remove: the runs with files can still go on.</span>
          <button class="btn sm" onClick={() => setAsking(undefined)}>OK</button>
        </>}
      </div>
    </div>
  );
}
