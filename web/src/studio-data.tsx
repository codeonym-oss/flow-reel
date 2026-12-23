// What every screen needs: the lists the server keeps, asked once for the whole studio, the chosen workspace, and a way to
// say something. A screen takes them with `useStudio()`.
import { type ReactNode, createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { toast as sonner } from "sonner";
import type { NotedReel, RunView, ScriptsView, StartedRun, WorkspaceView } from "../../src/studio/api.ts";
import { isGoing, send, usePolled } from "./data.ts";
import { type ReelItem, groupReels } from "./reels.ts";
import { useProject } from "./project.ts";

export type ScriptOf = { workspace: { id: string }; script: { name: string } };

interface Studio {
  /** The chosen workspace's id, or "" for all. */
  project: string;
  chosen?: WorkspaceView;
  /** Every workspace, and those the choice leaves. */
  everyWorkspace: WorkspaceView[];
  workspaces: WorkspaceView[];
  /** The reels and scripts of the chosen workspaces, and of all. */
  reels: ReelItem[];
  everyReel: ReelItem[];
  views: ScriptsView[];
  runs: RunView[];
  everyRun: RunView[];
  notes: NotedReel[];
  /** A workspace's title by its id. */
  titles: Map<string, string>;
  /** Several workspaces are shown: say which one a thing is in. */
  many: boolean;
  /** Each list has come once. */
  ready: boolean;
  error?: string;
  refresh: () => void;
  toast: (text: string) => void;
  /** Starts a run of each script, one after another. */
  start: (items: ScriptOf[], kind?: "check") => Promise<void>;
  /** Runs are being started. */
  starting: boolean;
}

/** How often the lists are asked for: often while a run goes on. */
const WORKING_MS = 2000, IDLE_MS = 5000;

const Context = createContext<Studio | undefined>(undefined);

export function useStudio(): Studio {
  const studio = useContext(Context);
  if (!studio) throw new Error("useStudio is used outside the studio");
  return studio;
}

const flat = (views: ScriptsView[]): ReelItem[] => { const { needYou, others, noReel } = groupReels(views); return [...needYou, ...others, ...noReel]; };

export function StudioData({ children }: { children: ReactNode }) {
  const project = useProject();
  const [every, setEvery] = useState(IDLE_MS);
  const workspaces = usePolled<WorkspaceView[]>("/api/workspaces", every);
  const runs = usePolled<RunView[]>("/api/runs", every);
  const reels = usePolled<ScriptsView[]>("/api/reels", every);
  const notes = usePolled<NotedReel[]>("/api/notes/all", every);
  const working = !!runs.data?.some(isGoing);
  useEffect(() => setEvery(working ? WORKING_MS : IDLE_MS), [working]);
  const [starting, setStarting] = useState(false);
  const toast = useCallback((text: string) => { sonner(text); }, []);
  const refresh = useCallback(() => { for (const list of [workspaces, runs, reels, notes]) list.refresh(); },
    [workspaces.refresh, runs.refresh, reels.refresh, notes.refresh]);
  const start = useCallback(async (items: ScriptOf[], kind?: "check") => {
    setStarting(true);
    const started: string[] = [];
    for (const { workspace, script } of items) {
      try { started.push((await send<StartedRun>("/api/runs", { workspace: workspace.id, name: script.name, ...(kind ? { kind } : {}) })).id); }
      catch (error) { sonner(`${script.name}: ${(error as Error).message}`); }
    }
    if (started.length) sonner(started.length === 1 ? `${started[0]} started.` : `${started.length} runs started. They take turns.`);
    setStarting(false);
    refresh();
  }, [refresh]);
  const value = useMemo((): Studio => {
    const mine = <T,>(list: T[], of: (one: T) => string) => (project ? list.filter((one) => of(one) === project) : list);
    const everyWorkspace = workspaces.data ?? [], everyRun = runs.data ?? [], everyView = reels.data ?? [];
    const views = mine(everyView, ({ workspace }) => workspace.id);
    const shown = mine(everyWorkspace, ({ id }) => id);
    return {
      project, chosen: everyWorkspace.find(({ id }) => id === project), everyWorkspace, workspaces: shown, views, reels: flat(views), everyReel: flat(everyView),
      runs: mine(everyRun, ({ workspace }) => workspace), everyRun, notes: mine(notes.data ?? [], ({ workspace }) => workspace),
      titles: new Map(everyWorkspace.map(({ id, title }) => [id, title])), many: shown.length > 1,
      ready: !!(workspaces.data && runs.data && reels.data), error: workspaces.error ?? runs.error ?? reels.error, refresh, toast, start, starting,
    };
  }, [project, workspaces.data, runs.data, reels.data, notes.data, workspaces.error, runs.error, reels.error, refresh, toast, start, starting]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
