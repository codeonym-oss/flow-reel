// The Reels page (GH-154): the reels that need you first, then the others, then the scripts without a reel yet; each with
// one action, and several recomposed at once.
import { useState } from "preact/hooks";
import type { OpenedScript, ScriptsView, StartedRun } from "../../src/studio/api.ts";
import { isGoing, send, usePolled, when } from "./data.ts";
import { useProject } from "./project.ts";
import { navigate } from "./route.ts";
import { reelUrl } from "./reel.tsx";
import { OpenScript, ReelPage } from "./script.tsx";
import { checkedAt, groupReels, type ReelItem } from "./reels.ts";

const key = ({ workspace, script }: ReelItem) => `${workspace.id}/${script.name}`;
const length = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.round(ms / 1000) % 60).padStart(2, "0")}`;

export function Reels({ rest, toast }: { rest: string[]; toast: (text: string) => void }) {
  const [slug, ...name] = rest;
  return slug && name.length ? <ReelPage slug={slug} name={name.join("/")} toast={toast} /> : <List toast={toast} />;
}

function List({ toast }: { toast: (text: string) => void }) {
  const project = useProject();
  const view = usePolled<ScriptsView[]>(`/api/reels${project ? `?workspace=${encodeURIComponent(project)}` : ""}`);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [making, setMaking] = useState(false);
  const { needYou, others, noReel } = groupReels(view.data ?? []);
  const all = [...needYou, ...others, ...noReel];
  const many = (view.data?.length ?? 0) > 1;
  const compose = async (items: ReelItem[], kind?: "check") => {
    setBusy(true);
    for (const { workspace, script } of items) {
      try { toast(`${(await send<StartedRun>("/api/runs", { workspace: workspace.id, name: script.name, ...(kind ? { kind } : {}) })).id} started.`); }
      catch (error) { toast(`${script.name}: ${(error as Error).message}`); }
    }
    setPicked(new Set());
    setBusy(false);
    view.refresh();
  };
  const pick = (item: ReelItem) => setPicked((before) => {
    const next = new Set(before);
    if (!next.delete(key(item))) next.add(key(item));
    return next;
  });
  const card = (item: ReelItem) => <Card key={key(item)} item={item} many={many} picked={picked.has(key(item))} pick={() => pick(item)}
    busy={busy} compose={() => compose([item])} />;
  return (
    <section class="screen" aria-labelledby="screen-title">
      <div class="hd">
        <h1 id="screen-title">Reels</h1>
        {view.data && <span class="sub">{others.length + needYou.filter(({ script }) => script.reel).length} made · {needYou.length} need you</span>}
        <span class="sp" />
        <OpenScript toast={toast} />
        {view.data && view.data.length > 0 && <button class="btn" aria-expanded={making ? "true" : "false"} onClick={() => setMaking(!making)}>New script</button>}
        {picked.size === 0 && all.some(({ script }) => script.reel) &&
          <button class="btn" disabled={busy} title="Each reel's steps in the app, with no voice or video, one at a time"
            onClick={() => compose(all.filter(({ script }) => script.reel), "check")}>Check all now</button>}
        {picked.size > 0 && <>
          <button class="btn" onClick={() => setPicked(new Set())}>Clear</button>
          <button class="btn primary" disabled={busy} onClick={() => compose(all.filter((item) => picked.has(key(item))))}>
            Recompose {picked.size === 1 ? "1 reel" : `${picked.size} reels`}</button>
        </>}
      </div>
      {making && view.data && <NewScript workspaces={view.data.map(({ workspace }) => workspace)} toast={toast} close={() => setMaking(false)} />}
      {view.error && !view.data && <div class="problem" role="alert">{view.error}</div>}
      {view.data && !all.length && <div class="empty">No scripts yet: add a project from the switcher at the top, then ask your agent for a reel.</div>}
      {needYou.length > 0 && <Group title="Need you" count={needYou.length}>{needYou.map(card)}</Group>}
      {others.length > 0 && <Group title={needYou.length ? "The others" : "Reels"} count={others.length}>{others.map(card)}</Group>}
      {noReel.length > 0 && <NoReel items={noReel} many={many} busy={busy} compose={compose} toast={toast}
        root={view.data?.length === 1 ? view.data[0]!.workspace.root : undefined} />}
    </section>
  );
}

/** A new script from the starter, in one of the shown workspaces, then opened in the editor (GH-260). */
function NewScript({ workspaces, toast, close }: { workspaces: ScriptsView["workspace"][]; toast: (text: string) => void; close: () => void }) {
  const [workspace, setWorkspace] = useState(workspaces[0]!.id);
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const make = async (event: Event) => {
    event.preventDefault();
    setBusy(true);
    try {
      const made = await send<OpenedScript>("/api/scripts", { workspace, name: name.trim(), url: url.trim() });
      close();
      navigate(`/reels/${made.slug}/${made.name}`);
    } catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  const chosen = workspaces.find((one) => one.id === workspace);
  return (
    <form class="card newscript" onSubmit={make}>
      {workspaces.length > 1 && <label>Project<select class="field" value={workspace} onChange={(event) => setWorkspace((event.target as HTMLSelectElement).value)}>
        {workspaces.map((one) => <option key={one.id} value={one.id}>{one.title}</option>)}</select></label>}
      <label>Name<input class="field mono" placeholder="saved-views" value={name} required autoFocus
        onInput={(event) => setName((event.target as HTMLInputElement).value)} /></label>
      <label>The app's address<input class="field mono" placeholder="http://localhost:3000/" value={url} required
        onInput={(event) => setUrl((event.target as HTMLInputElement).value)} /></label>
      <span class="faint small">{chosen ? `${chosen.scripts.replace(/\/?$/, "/")}${name.trim() || "<name>"}.reel.ts` : ""}</span>
      <span class="sp" />
      <button type="button" class="btn" onClick={close}>Cancel</button>
      <button class="btn primary" disabled={busy || !name.trim() || !url.trim()}>Create and open</button>
    </form>
  );
}

function Group({ title, count, children }: { title: string; count: number; children: preact.ComponentChildren }) {
  return <div class="group"><h2>{title} <span class="faint">{count}</span></h2><div class="reel-grid">{children}</div></div>;
}

/** A reel as a card; without `pick`, it can't be selected (Home, GH-156). */
export function Card({ item: { workspace, script, why }, many, picked = false, pick, busy, compose }: {
  item: ReelItem; many: boolean; picked?: boolean; pick?: () => void; busy: boolean; compose: () => void;
}) {
  const reel = script.reel;
  const last = script.runs[0];
  const page = `/reels/${workspace.slug}/${script.name}`;
  const going = last && isGoing(last) ? last : undefined;
  const checking = script.check && isGoing(script.check) ? script.check : undefined;
  const checked = checkedAt(script);
  const action = going ? <a class="btn sm" href={`/run/${going.id}`}>Watch the run</a>
    : checking ? <a class="btn sm" href={`/run/${checking.id}`}>Watch the check</a>
    : typeof why === "object" ? <a class="btn sm primary" href={`/run/${"app" in why ? why.check.id : last!.id}`}>See why</a>
    : why === "changed" ? <button class="btn sm primary" disabled={busy} onClick={compose}>Recompose</button>
    : <a class="btn sm" href={page}>Watch</a>;
  return (
    <div class={`card reelcard ${picked ? "picked" : ""}`}>
      <div class="still">
        {reel && <video src={`${reelUrl(workspace.id, script.name, "video.mp4")}#t=0.5`} preload="metadata" muted playsInline aria-hidden="true" />}
        {reel && <span class="len mono">{length(reel.ms)}</span>}
        {pick && <label class="tick" title="Select to recompose"><input type="checkbox" checked={picked} onChange={pick} aria-label={`Select ${script.name}`} /></label>}
      </div>
      <div class="body">
        <div class="row"><h3><a href={page}>{script.name}</a></h3>{many && <span class="faint small">{workspace.title}</span>}</div>
        {going ? <span class={`st ${going.waiting ? "waiting" : "running"}`}>{going.waiting ? "waiting its turn" : `composing · ${going.phase ?? "starting"}`}</span>
          : checking ? <span class="st running">checking against the app</span>
          : typeof why === "object" && "app" in why ? <span class="st changed clip" title={why.app}>App changed: {why.app}</span>
          : typeof why === "object" ? <span class="st failed clip" title={why.failed}>Last run failed: {why.failed}</span>
          : why === "changed" ? <span class="st changed">Script changed since this reel</span>
          : why === "unchecked" ? <span class="st stopped">Not checked since {checked ? when(checked) : "it was made"}</span>
          : <span class="faint small">{reel ? `${why === "current" ? "Current · " : ""}${checked && checked !== reel.at ? `checked ${when(checked)}` : `made ${when(reel.at)}`}` : ""}</span>}
        <div class="row">{action}</div>
      </div>
    </div>
  );
}

function NoReel({ items, many, busy, compose, toast, root }: {
  items: ReelItem[]; many: boolean; busy: boolean; compose: (items: ReelItem[]) => void; toast: (text: string) => void; root?: string;
}) {
  const copy = async () => {
    const text = `Make a flow-reel reel of <the feature to show>${root ? ` in ${root}` : ""}: plan the story, write its script, and compose it.`;
    try { await navigator.clipboard.writeText(text); toast("Copied: paste it to your agent and name the feature."); }
    catch { toast(text); }
  };
  return (
    <div class="group">
      <div class="hd"><h2>No reel yet <span class="faint">{items.length}</span></h2><span class="sp" />
        <button class="btn sm" onClick={copy}>Copy a request for your agent</button></div>
      <div class="card norel">
        {items.map((item) => (
          <div class="row" key={key(item)}>
            <span><a href={`/reels/${item.workspace.slug}/${item.script.name}`}><b>{item.script.name}</b></a> <span class="faint mono xs">{item.script.path}</span>{many && <span class="faint small"> · {item.workspace.title}</span>}</span>
            <button class="btn sm" disabled={busy} onClick={() => compose([item])}>Make the reel</button>
          </div>
        ))}
      </div>
    </div>
  );
}
