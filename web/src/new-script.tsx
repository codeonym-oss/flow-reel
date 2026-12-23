// A new script from the starter (GH-260), or one opened by its full path, as an agent's message names it. Any screen asks
// for it with `askForScript()`.
import { type FormEvent, useEffect, useState } from "react";
import type { OpenedScript } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { send } from "./data.ts";
import { navigate } from "./route.ts";
import { useStudio } from "./studio-data.tsx";

type Asked = "new" | "open";
const ASKED = "flow-reel-script";
export const askForScript = (what: Asked = "new") => { dispatchEvent(new CustomEvent(ASKED, { detail: what })); };

/** Opens a script's page by the script's full path. */
export async function openByPath(path: string) {
  const opened = await send<OpenedScript>("/api/scripts/open", { path: path.trim() });
  navigate(`/reels/${opened.slug}/${opened.name}`);
}

export function ScriptDialog() {
  const [asked, setAsked] = useState<Asked>();
  useEffect(() => {
    const onAsk = (event: Event) => setAsked((event as CustomEvent<Asked>).detail);
    addEventListener(ASKED, onAsk);
    return () => removeEventListener(ASKED, onAsk);
  }, []);
  return (
    <Dialog open={!!asked} onOpenChange={(open) => { if (!open) setAsked(undefined); }}>
      <DialogContent className="p-6 sm:max-w-lg">{asked === "open" ? <Open close={() => setAsked(undefined)} /> : <New close={() => setAsked(undefined)} toOpen={() => setAsked("open")} />}</DialogContent>
    </Dialog>
  );
}

function New({ close, toOpen }: { close: () => void; toOpen: () => void }) {
  const { views, project, toast } = useStudio();
  const [workspace, setWorkspace] = useState(project || views[0]?.workspace.id || "");
  const [name, setName] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = views.find((one) => one.workspace.id === workspace)?.workspace;
  const make = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const made = await send<OpenedScript>("/api/scripts", { workspace, name: name.trim(), url: url.trim() });
      close();
      navigate(`/reels/${made.slug}/${made.name}`);
    } catch (error) { toast((error as Error).message); }
    setBusy(false);
  };
  return (
    <form onSubmit={make} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle className="title text-lg">New script</DialogTitle>
        <DialogDescription>It starts from the starter and opens in the editor. An agent can write it for you too: ask for a reel of the feature.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        {views.length > 1 && <Field>
          <FieldLabel htmlFor="ns-workspace">Workspace</FieldLabel>
          <Select value={workspace} onValueChange={setWorkspace}>
            <SelectTrigger id="ns-workspace" className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent>{views.map(({ workspace: one }) => <SelectItem key={one.id} value={one.id}>{one.title}</SelectItem>)}</SelectContent>
          </Select>
        </Field>}
        <Field>
          <FieldLabel htmlFor="ns-name">Name</FieldLabel>
          <Input id="ns-name" placeholder="saved-views" value={name} required autoFocus onChange={(event) => setName(event.target.value)} />
          <FieldDescription className="font-mono text-xs">{chosen ? `${chosen.scripts.replace(/\/?$/, "/")}${name.trim() || "<name>"}.reel.ts` : ""}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="ns-url">The app's address</FieldLabel>
          <Input id="ns-url" placeholder="http://localhost:3000/" value={url} required onChange={(event) => setUrl(event.target.value)} />
        </Field>
      </FieldGroup>
      <DialogFooter className="sm:items-center">
        <Button type="button" variant="ghost" className="sm:mr-auto" onClick={toOpen}>Open one by its path</Button>
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={busy || !workspace || !name.trim() || !url.trim()}>Create and open</Button>
      </DialogFooter>
    </form>
  );
}

function Open({ close }: { close: () => void }) {
  const { toast } = useStudio();
  const [path, setPath] = useState("");
  const open = async (event: FormEvent) => {
    event.preventDefault();
    try { await openByPath(path); close(); } catch (error) { toast((error as Error).message); }
  };
  return (
    <form onSubmit={open} className="flex flex-col gap-6">
      <DialogHeader>
        <DialogTitle className="title text-lg">Open a script</DialogTitle>
        <DialogDescription>Paste its full path, as your agent's message names it.</DialogDescription>
      </DialogHeader>
      <Input aria-label="The script's full path" className="font-mono text-xs" placeholder="/path/to/reels/tour.reel.ts" value={path} autoFocus spellCheck={false} onChange={(event) => setPath(event.target.value)} />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={close}>Cancel</Button>
        <Button type="submit" disabled={!path.trim()}>Open</Button>
      </DialogFooter>
    </form>
  );
}
