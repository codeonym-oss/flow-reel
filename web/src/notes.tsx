// The Notes page: every note on every reel (GH-185), open ones first, under the reel they are on. A note opens its reel at its
// moment; a reel's open notes are handed to an agent as one request.
import { useState } from "react";
import { Check, Copy, RotateCcw } from "lucide-react";
import type { NoteView, NotedReel } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { PageHeader, Screen } from "@/components/studio";
import { NothingLeft, SearchBox, Segments, Toolbar } from "@/components/filters";
import { cn } from "@/lib/utils";
import { length, nameOf, plural, send, when } from "./data.ts";
import { ReelPicture } from "./picture.tsx";
import { pathOf } from "./reels.tsx";
import { useSearch } from "./route.ts";
import { useStudio } from "./studio-data.tsx";

export function Notes() {
  const { notes, reels, ready, titles, toast, refresh } = useStudio();
  const [search, set] = useSearch();
  const text = (search.get("q") ?? ""), state = search.get("state") ?? "open";
  const has = (reel: NotedReel, note: NoteView) => `${reel.name} ${note.text} ${note.step?.comment ?? ""}`.toLowerCase().includes(text.toLowerCase());
  const count = (which: string) => notes.reduce((sum, reel) => sum + reel.notes.filter((note) => has(reel, note) && (which === "all" || !note.resolved === (which === "open"))).length, 0);
  const shown = notes.map((reel) => ({ reel, list: reel.notes.filter((note) => has(reel, note) && (state === "all" || !note.resolved === (state === "open"))) })).filter(({ list }) => list.length)
    .sort((a, b) => Math.max(...b.list.map(({ at }) => Date.parse(at))) - Math.max(...a.list.map(({ at }) => Date.parse(at))));
  const every = notes.reduce((sum, reel) => sum + reel.notes.length, 0);
  const handOver = (text: string) => navigator.clipboard?.writeText(text).then(() => toast("Copied: paste it to your agent."), () => toast(text));
  return (
    <Screen>
      <PageHeader title="Notes" note={every ? `${count("open")} open` : undefined} description="What you want changed, at the moment of the reel where you saw it. Your agent makes the changes; flow-reel never does." />
      {every === 0 ? ready && <div className="flex max-w-xl flex-col items-start gap-5 py-12">
        <h2 className="title text-3xl leading-tight text-balance">Pause a reel where something should change, and say what</h2>
        <p className="text-base leading-relaxed text-muted-foreground">A note keeps its moment, its step and the version you were watching. When you are done, hand them all to your agent in one request.</p>
        {reels.some(({ script }) => script.reel) && <Button asChild><a href={`${pathOf(reels.filter(({ script }) => script.reel).sort((a, b) => Date.parse(b.script.reel!.at) - Date.parse(a.script.reel!.at))[0]!)}?side=notes`}>Watch the newest reel</a></Button>}
      </div> : <div className="flex flex-col gap-4">
        <Toolbar>
          <SearchBox value={text} onChange={(q) => set({ q })} placeholder="Find a note" />
          <Segments label="Notes" value={state} onChange={(key) => set({ state: key === "open" ? undefined : key })} options={[{ key: "open", label: "Open", count: count("open") || undefined }, { key: "resolved", label: "Resolved", count: count("resolved") }, { key: "all", label: "All", count: count("all") }]} />
        </Toolbar>
        {!shown.length && (text ? <NothingLeft what="notes" clear={() => set({ q: undefined })} /> : <p className="py-16 text-center text-muted-foreground">No open notes</p>)}
        {shown.map(({ reel, list }) => {
          const item = reels.find(({ workspace, script }) => workspace.id === reel.workspace && script.name === reel.name), open = reel.notes.filter(({ resolved }) => !resolved).length;
          return (
            <section key={`${reel.workspace}/${reel.name}`} className="panel overflow-hidden">
              <header className="flex flex-wrap items-center gap-4 border-b border-border px-5 py-4">
                {item && <ReelPicture item={item} still className="h-11 w-20 shrink-0 rounded-md" />}
                <div className="flex min-w-0 flex-1 flex-col"><h2 className="title truncate text-base">{item ? <a href={`${pathOf(item)}?side=notes`} className="hover:underline">{nameOf(reel.name).title}</a> : nameOf(reel.name).title}</h2>
                  <span className="truncate text-[0.8125rem] text-muted-foreground">{titles.get(reel.workspace)}{reel.version ? ` · version ${reel.version} now` : ""}</span></div>
                {reel.request && <Button size="sm" onClick={() => handOver(reel.request!)}><Copy />Hand {plural(open, "note")} to your agent</Button>}
              </header>
              <ul className="divide-y divide-border">{list.map((note) => <NoteRow key={note.id} note={note} newest={reel.version} href={item && `${pathOf(item)}?side=notes&at=${note.ms}`}
                resolve={async () => { await send("/api/notes/resolve", { workspace: reel.workspace, name: reel.name, id: note.id, resolved: !note.resolved }).catch((error: Error) => toast(error.message)); refresh(); }} />)}</ul>
            </section>);
        })}
      </div>}
    </Screen>
  );
}

/** A note: its moment, what it says, the step it is on, and whether it is resolved. */
export function NoteRow({ note, newest, href, go, resolve }: { note: NoteView; newest?: number; href?: string; go?: () => void; resolve: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const moment = "mt-px w-12 shrink-0 text-left font-medium text-now tabular hover:underline";
  return (
    <li className="group/note flex items-start gap-4 px-5 py-3.5">
      {go ? <button className={moment} title="Go to this moment" onClick={go}>{length(note.ms)}</button> : <a className={moment} title="Open the reel at this moment" href={href}>{length(note.ms)}</a>}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className={cn("[overflow-wrap:anywhere]", note.resolved && "text-muted-foreground line-through decoration-ink-3")}>{note.text}</p>
        <p className="truncate text-xs text-ink-3">{[note.step && `Step ${note.step.number}${note.step.comment ? `: ${note.step.comment}` : ""}`, note.version && newest && note.version !== newest && `on version ${note.version}`, when(note.at)].filter(Boolean).join(" · ")}</p>
      </div>
      <Button size="sm" variant="ghost" disabled={busy} onClick={async () => { setBusy(true); await resolve(); setBusy(false); }}>{note.resolved ? <><RotateCcw />Reopen</> : <><Check />Resolve</>}</Button>
    </li>
  );
}
