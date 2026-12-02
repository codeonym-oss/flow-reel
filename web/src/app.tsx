// The studio's shell (GH-134): the side bar with the workspace and the screens, the top bar, and the screen of the
// current path.
import { useCallback, useEffect, useState } from "react";
import { toast as sonner } from "sonner";
import { Clapperboard, Home as HomeIcon, Moon, Play, Settings as SettingsIcon, Sun, type LucideIcon } from "lucide-react";
import type { Hello, RunView, Screen, ScriptsView, WorkspaceView } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dot } from "@/components/studio";
import { cn } from "@/lib/utils";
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
/** The places that exist (GH-153); a run's page is under Runs. */
const PLACES: { screen: Screen; href: string; icon: LucideIcon }[] = [
  { screen: "home", href: "/", icon: HomeIcon },
  { screen: "reels", href: "/reels", icon: Clapperboard },
  { screen: "runs", href: "/runs", icon: Play },
];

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
    void ask();
    const every = setInterval(ask, 5000);
    return () => { stopped = true; clearInterval(every); };
  }, []);
  return hello;
}

export function App() {
  const { screen, rest } = useRoute();
  const [theme, toggleTheme] = useTheme();
  const server = useServer();
  const toast = useCallback((text: string) => { sonner(text); }, []);
  const workspaces = usePolled<WorkspaceView[]>("/api/workspaces");
  const runs = usePolled<RunView[]>("/api/runs");
  const project = useProject();
  const chosen = workspaces.data?.find(({ id }) => id === project);
  const reels = usePolled<ScriptsView[]>(`/api/reels${project ? `?workspace=${encodeURIComponent(project)}` : ""}`);
  const refresh = () => { workspaces.refresh(); runs.refresh(); reels.refresh(); };
  const count = reels.data && runs.data && workspaces.data ? needs(reels.data, runs.data.filter((run) => !project || run.workspace === project),
    workspaces.data.filter(({ id }) => !project || id === project)).length : 0;
  useEffect(() => { document.title = `${TITLES[screen]} · flow-reel studio`; }, [screen]);
  const current = (s: Screen) => s === screen || (s === "runs" && screen === "run");
  const switcher = (compact: boolean) => <Switcher workspaces={workspaces.data ?? []} chosen={chosen} toast={toast} added={workspaces.refresh} compact={compact} />;
  const themeButton = (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={theme === "dark" ? "Switch to light" : "Switch to dark"} onClick={toggleTheme}>
          {theme === "dark" ? <Sun /> : <Moon />}
        </Button>
      </TooltipTrigger>
      <TooltipContent>{theme === "dark" ? "Light" : "Dark"}</TooltipContent>
    </Tooltip>
  );
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-dvh overflow-hidden bg-background" onClick={follow}>
        <aside aria-label="The studio" className="hidden w-60 shrink-0 flex-col border-r border-border bg-sheet md:flex">
          <a href="/" className="flex items-center gap-2.5 px-4 pt-4 pb-3" aria-label="flow-reel studio, home">
            <Logo size={48} light={theme === "light"} spinning={!!runs.data?.some((run) => run.state === "running")} />
            <span className="flex flex-col leading-tight">
              <span className="text-[15px] font-semibold tracking-tight">flow-reel</span>
              <span className="text-xs text-muted-foreground">studio</span>
            </span>
          </a>
          <div className="px-3 pb-3">{switcher(false)}</div>
          <nav aria-label="Screens" className="flex flex-col gap-0.5 px-3">
            {PLACES.map(({ screen: s, href, icon: Icon }) => (
              <a key={s} href={href} aria-current={current(s) ? "page" : undefined}
                className="group relative flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground">
                <span aria-hidden className="absolute top-2 bottom-2 -left-3 w-0.5 rounded-r bg-now opacity-0 group-aria-[current=page]:opacity-100" />
                <Icon className="size-4" aria-hidden />{TITLES[s]}
                {s === "home" && count > 0 && <span className="ml-auto rounded-full bg-you px-1.5 font-mono text-2xs font-semibold text-on-you tabular" aria-label={`${count} need you`}>{count}</span>}
              </a>
            ))}
          </nav>
          <div className="mt-auto flex flex-col gap-0.5 border-t border-border p-3">
            <a href="/settings" aria-current={screen === "settings" ? "page" : undefined}
              className="flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-foreground">
              <SettingsIcon className="size-4" aria-hidden />Settings
            </a>
            <div className="flex items-center gap-2 px-2.5 pt-2 text-xs text-muted-foreground">
              <Dot tone={server === "gone" ? "fail" : server ? "run" : "wait"} />
              <span className="truncate">{server === "gone" ? "Stopped" : server ? `Running · v${server.version}` : "Connecting…"}</span>
              <span className="ml-auto">{themeButton}</span>
            </div>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-4 sm:px-6">
            <a href="/" className="md:hidden" aria-label="flow-reel studio, home"><Logo size={32} light={theme === "light"} /></a>
            <div className="min-w-0 md:hidden">{switcher(true)}</div>
            <nav aria-label="Where you are" className="hidden min-w-0 items-center gap-2 text-sm md:flex">
              <span className="truncate text-muted-foreground">{chosen?.title ?? "All workspaces"}</span>
              <span className="text-ink-3" aria-hidden>/</span>
              <span className="truncate font-medium">{TITLES[screen]}</span>
            </nav>
            <span className="flex-1" />
            <Pill runs={runs.data ?? []} workspace={chosen?.id} />
            <span className="md:hidden">{themeButton}</span>
          </header>
          {server === "gone" && <div role="alert" className="border-b border-fail/30 bg-fail-soft px-6 py-2 text-sm text-fail">
            The studio stopped. Run <code className="rounded bg-fail/10 px-1">flow-reel studio</code> again to reopen it.
          </div>}
          <main className="relative min-h-0 flex-1 overflow-auto">
            {screen === "home" ? <Home lists={{ reels: reels.data, runs: runs.data, workspaces: workspaces.data, refresh }} project={project} toast={toast} />
              : screen === "run" && rest.length ? <Run rest={rest} toast={toast} />
              : screen === "run" || screen === "runs" ? <Runs toast={toast} />
              : screen === "settings" ? <Settings toast={toast} />
              : <Reels rest={rest} toast={toast} />}
          </main>
          <nav aria-label="Screens" className="flex shrink-0 items-stretch justify-around border-t border-border bg-sheet pb-[env(safe-area-inset-bottom)] md:hidden">
            {[...PLACES, { screen: "settings" as const, href: "/settings", icon: SettingsIcon }].map(({ screen: s, href, icon: Icon }) => (
              <a key={s} href={href} aria-current={current(s) ? "page" : undefined}
                className="relative flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-2xs text-muted-foreground aria-[current=page]:text-foreground">
                <Icon className="size-5" aria-hidden />{TITLES[s]}
                {s === "home" && count > 0 && <span className="absolute top-2 left-[calc(50%+6px)] rounded-full bg-you px-1 font-mono text-[10px] font-semibold text-on-you">{count}</span>}
                <span aria-hidden className={cn("absolute top-0 h-0.5 w-8 rounded-b bg-now", !current(s) && "opacity-0")} />
              </a>
            ))}
          </nav>
        </div>
      </div>
      <Toaster position="bottom-right" />
    </TooltipProvider>
  );
}
