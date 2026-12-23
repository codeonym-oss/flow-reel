// Clean, wherever a workspace's run files show: what would go, then a yes.
import { useState } from "react";
import type { CleanPreview, Cleaned, WorkspaceView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Ask } from "@/components/studio";
import { plural, send, size } from "./data.ts";
import { useStudio } from "./studio-data.tsx";

export function CleanButton({ workspace: w }: { workspace: WorkspaceView }) {
  const { toast, refresh } = useStudio();
  const [asking, setAsking] = useState<CleanPreview>();
  const [busy, setBusy] = useState(false);
  const ask = async () => {
    setBusy(true);
    try {
      const response = await fetch(`/api/clean?workspace=${encodeURIComponent(w.id)}`);
      if (!response.ok) throw new Error(((await response.json()) as { error: string }).error);
      const preview = await response.json() as CleanPreview;
      if (preview.runs) setAsking(preview); else toast("Nothing to remove: the runs with files can still go on, so they keep them.");
    } catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  const remove = async () => {
    setBusy(true);
    try {
      const cleaned = await send<Cleaned>("/api/clean", { workspace: w.id });
      toast(cleaned.runs ? `Removed ${size(cleaned.bytes)} from ${w.title}. Its runs stay listed.` : `Nothing to remove from ${w.title}.`);
    } catch (error) { toast((error as Error).message); }
    setAsking(undefined);
    setBusy(false);
    refresh();
  };
  return <>
    <Button size="sm" variant="outline" disabled={busy} onClick={ask}>Clean</Button>
    <Ask open={!!asking} close={() => setAsking(undefined)} danger busy={busy} no="Keep" yes={`Remove ${size(asking?.bytes ?? 0)}`} act={remove} title={`Remove ${size(asking?.bytes ?? 0)} from ${w.title}?`}>
      The files of {plural(asking?.runs ?? 0, "finished run")} go, and with them the older versions they hold. The runs stay listed, and the reels stay. This can't be undone.
    </Ask>
  </>;
}
