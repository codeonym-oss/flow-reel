// The top bar's project switcher (GH-153): all projects or one, a missing folder marked, and adding a project by its
// folder, with init when it has no flow-reel.json (story decision 003).
import { useEffect, useRef, useState } from "preact/hooks";
import type { AddedWorkspace, WorkspaceView } from "../../src/studio/api.ts";
import { send } from "./data.ts";
import { chooseProject } from "./project.ts";

export function Switcher({ workspaces, chosen, toast, added }: {
  workspaces: WorkspaceView[]; chosen?: WorkspaceView; toast: (text: string) => void; added: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => { if (!box.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpen(false); button.current?.focus(); } };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  const pick = (id: string) => { chooseProject(id); setOpen(false); button.current?.focus(); };
  return (
    <div class="switcher" ref={box}>
      <button ref={button} class="iconbtn project" aria-expanded={open} onClick={() => setOpen(!open)}>
        <span class="faint small">Project</span><b>{chosen?.title ?? "All projects"}</b>
        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4.5 6.5 8 10l3.5-3.5" /></svg>
      </button>
      {open && <div class="menu">
        <button aria-pressed={!chosen} onClick={() => pick("")}>All projects</button>
        {workspaces.map((w) => (
          <button key={w.id} aria-pressed={w.id === chosen?.id} onClick={() => pick(w.id)}>
            <span>{w.title}</span>
            <span class={`faint mono xs ${w.missing ? "why" : ""}`} title={w.root}>{w.missing ? `folder gone: ${w.root}` : w.root}</span>
          </button>
        ))}
        <Add added={(id, text) => { toast(text); added(); pick(id); }} />
      </div>}
    </div>
  );
}

function Add({ added }: { added: (id: string, text: string) => void }) {
  const [path, setPath] = useState("");
  const [offer, setOffer] = useState<Extract<AddedWorkspace, { needs: "init" }>>();
  const [title, setTitle] = useState("");
  const [problem, setProblem] = useState<string>();
  const [busy, setBusy] = useState(false);
  const submit = async (init?: { title: string }) => {
    setBusy(true);
    setProblem(undefined);
    try {
      const answer = await send<AddedWorkspace>("/api/workspaces", { path: path.trim(), ...(init ? { init } : {}) });
      if ("needs" in answer) { setOffer(answer); setTitle(answer.title); }
      else { added(answer.added.id, `${answer.added.title} (${answer.added.slug}) is a workspace on this computer.`); setPath(""); setOffer(undefined); }
    } catch (error) { setProblem((error as Error).message); }
    setBusy(false);
  };
  return (
    <form class="add" onSubmit={(event) => { event.preventDefault(); if (path.trim()) submit(); else setProblem("Type the project's folder first."); }}>
      <label class="label" for="ws-path">Add a project</label>
      <div class="line">
        <input class="field" id="ws-path" placeholder="~/code/my-app" value={path} autocomplete="off" spellcheck={false}
          onInput={(event) => { setPath(event.currentTarget.value); setOffer(undefined); }} />
        <button class="btn primary" disabled={busy}>Add</button>
      </div>
      {offer ? <div class="offer">
        <span class="small"><span class="mono">{offer.root}</span> has no flow-reel.json yet. Make it a workspace, with its scripts
          in <span class="mono">{offer.scripts}/</span>, as <span class="mono">flow-reel init</span> does:</span>
        <div class="line">
          <input class="field ui" aria-label="The workspace's title" value={title} onInput={(event) => setTitle(event.currentTarget.value)} />
          <button type="button" class="btn" disabled={busy || !title.trim()} onClick={() => submit({ title: title.trim() })}>Make it a workspace</button>
        </div>
      </div> : !problem && <span class="faint small">A folder with a flow-reel.json. Without one, the studio offers to make it, as <span class="mono">flow-reel init</span> does.</span>}
      {problem && <span class="why" role="alert">{problem}</span>}
    </form>
  );
}
