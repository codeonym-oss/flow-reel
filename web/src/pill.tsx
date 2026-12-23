// The run going on in the chosen workspace (GH-153 decision 002), at the foot of the side bar on every page, opening it.
import { useEffect, useState } from "react";
import { Dot } from "@/components/studio";
import { cn } from "@/lib/utils";
import { nameOf, took } from "./data.ts";
import { going } from "./shell.ts";
import { useStudio } from "./studio-data.tsx";

export function NowRunning({ folded }: { folded: boolean }) {
  const { runs } = useStudio();
  const now = going(runs);
  const [, tick] = useState(0);
  useEffect(() => { if (!now) return; const every = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(every); }, [!now]);
  if (!now) return null;
  const { run, waiting } = now;
  const held = run.state === "held";
  const doing = run.waiting ? `Waits to ${run.waiting.phase}` : held ? "Waits for you" : run.phase ? { record: "Recording", voice: "Voicing", plan: "Planning", render: "Rendering", publish: "Publishing", check: "Checking" }[run.phase] ?? run.phase : "Starting";
  const tone = run.waiting || run.state === "queued" ? "wait" : held ? "now" : "live";
  const phases = run.kind ? 1 : 5;
  if (folded) return <a href={`/run/${run.id}`} aria-label={`${run.id}: ${doing}`} className="grid size-9 place-items-center rounded-lg bg-card shadow-lift-sm"><Dot tone={tone} /></a>;
  return (
    <a href={`/run/${run.id}`} className="flex flex-col gap-2 rounded-xl bg-card p-3 shadow-lift-sm transition-colors hover:bg-accent">
      <span className="flex items-center gap-2 text-xs text-muted-foreground"><Dot tone={tone} />{doing}<span className="ml-auto tabular">{took((Date.now() - Date.parse(run.startedAt)) / 1000)}</span></span>
      <span className="truncate font-medium">{nameOf(run.script).title}</span>
      <span aria-hidden className="flex gap-1">{Array.from({ length: phases }, (_, i) => <i key={i} className={cn("h-1 flex-1 rounded-full", i < run.finished ? "bg-run" : i === run.finished ? held ? "bg-you" : "animate-pulse-soft bg-run/60" : "bg-mark-2")} />)}</span>
      {waiting > 0 && <span className="text-xs text-ink-3">{waiting} more waiting</span>}
    </a>
  );
}
