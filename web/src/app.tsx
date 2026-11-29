// The studio's shell (GH-134): the side bar of screens, the top bar, and the screen of the current path.
import type { ComponentChildren } from "preact";
import { useCallback, useEffect, useState } from "preact/hooks";
import type { Hello, RunView, Screen, ScriptsView, WorkspaceView } from "../../src/studio/api.ts";
import { usePolled } from "./data.ts";
import { Logo } from "./logo.tsx";
import { Pill } from "./pill.tsx";
import { useProject } from "./project.ts";
import { follow, useRoute } from "./route.ts";
import { Switcher } from "./switcher.tsx";
import { useTheme } from "./theme.ts";
import { Home } from "./home.tsx";
import { needs } from "./home.ts";
import { Reels } from "./reels.tsx";
import { Run } from "./run.tsx";
import { Runs } from "./runs.tsx";
import { Settings } from "./settings.tsx";

const TITLES: Record<Screen, string> = { home: "Home", reels: "Reels", runs: "Runs", run: "Run", settings: "Settings" };
/** The side bar: the places that exist (GH-153); a run's page is under Runs. */
const PLACES = ["home", "reels", "runs"] as const satisfies Screen[];

const ICONS: Record<(typeof PLACES)[number] | "settings", ComponentChildren> = {
  home: <path d="M3 9.5 10 3.5l7 6V17h-4.5v-4.5h-5V17H3z" />,
  runs: <><circle cx="10" cy="10" r="7.5" /><circle cx="10" cy="10" r="2.5" fill="currentColor" /></>,
  reels: <><rect x="2.5" y="4" width="15" height="12" rx="2" /><path d="M8.5 7.5v5l4-2.5z" fill="currentColor" /></>,
  settings: <><circle cx="10" cy="10" r="2.8" /><path d="M10 2v2.5M10 15.5V18M2 10h2.5M15.5 10H18M4.3 4.3l1.8 1.8M13.9 13.9l1.8 1.8M4.3 15.7l1.8-1.8M13.9 6.1l1.8-1.8" /></>,
};

/** Whether the studio's server still answers: it stops with Ctrl+C in its terminal. */
function useServer(): Hello | "gone" | undefined {
  const [hello, setHello] = useState<Hello | "gone">();
  useEffect(() => {
    let stopped = false;
    const ask = async () => {
      let answer: Hello | "gone";
      try {
        const response = await fetch("/api/hello");
        answer = response.ok ? await response.json() as Hello : "gone";
      } catch { answer = "gone"; }
      if (!stopped) setHello(answer);
    };
    ask();
    const every = setInterval(ask, 5000);
    return () => { stopped = true; clearInterval(every); };
  }, []);
  return hello;
}

/** Short messages at the bottom, each gone after a few seconds. */
function useToasts(): [string[], (text: string) => void] {
  const [toasts, setToasts] = useState<string[]>([]);
  const toast = useCallback((text: string) => {
    setToasts((all) => [...all, text]);
    setTimeout(() => setToasts((all) => all.filter((one) => one !== text)), 5000);
  }, []);
  return [toasts, toast];
}

export function App() {
  const { screen, rest } = useRoute();
  const [theme, toggleTheme] = useTheme();
  const server = useServer();
  const [toasts, toast] = useToasts();
  const workspaces = usePolled<WorkspaceView[]>("/api/workspaces");
  const runs = usePolled<RunView[]>("/api/runs");
  const project = useProject();
  const chosen = workspaces.data?.find(({ id }) => id === project);
  const reels = usePolled<ScriptsView[]>(`/api/reels${project ? `?workspace=${encodeURIComponent(project)}` : ""}`);
  const refresh = () => { workspaces.refresh(); runs.refresh(); reels.refresh(); };
  const count = reels.data && runs.data && workspaces.data ? needs(reels.data, runs.data.filter((run) => !project || run.workspace === project),
    workspaces.data.filter(({ id }) => !project || id === project)).length : 0;
  useEffect(() => { document.title = `${TITLES[screen]} · flow-reel studio`; }, [screen]);
  return (
    <div class="shell" onClick={follow}>
      <nav class="rail" aria-label="Screens">
        <div class="logo" title={typeof server === "object" ? `flow-reel ${server.version}` : "flow-reel"}><Logo light={theme === "light"} /></div>
        {PLACES.map((s) => (
          <a href={s === "home" ? "/" : `/${s}`} aria-current={s === screen || (s === "runs" && screen === "run") ? "page" : undefined}><svg viewBox="0 0 20 20" aria-hidden="true">{ICONS[s]}</svg>{TITLES[s]}
            {s === "home" && count > 0 && <span class="count" aria-label={`${count} need you`}>{count}</span>}</a>
        ))}
        <span class="spacer" />
        <a href="/settings" aria-current={screen === "settings" ? "page" : undefined}><svg viewBox="0 0 20 20" aria-hidden="true">{ICONS.settings}</svg>Settings</a>
      </nav>
      <header class="top">
        <Switcher workspaces={workspaces.data ?? []} chosen={chosen} toast={toast} added={workspaces.refresh} />
        <div class="crumbs"><b>{TITLES[screen]}</b></div>
        <span class="sp" />
        <Pill runs={runs.data ?? []} workspace={chosen?.id} />
        <button class="iconbtn" aria-label="Switch light and dark" onClick={toggleTheme}>
          <svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="5.5" /><path d="M8 2.5a5.5 5.5 0 0 0 0 11z" fill="currentColor" /></svg>
        </button>
      </header>
      <main>
        {server === "gone" && <div class="banner" role="alert">The studio stopped. Run <code>flow-reel studio</code> again to reopen it.</div>}
        {screen === "home" ? <Home lists={{ reels: reels.data, runs: runs.data, workspaces: workspaces.data, refresh }} project={project} toast={toast} /> : screen === "run" && rest.length ? <Run rest={rest} toast={toast} /> : screen === "run" || screen === "runs" ? <Runs toast={toast} /> : screen === "settings" ? <Settings toast={toast} /> : <Reels rest={rest} toast={toast} />}
      </main>
      <div class="toasts" role="status">{toasts.map((text) => <div class="toast" key={text}>{text}</div>)}</div>
    </div>
  );
}
