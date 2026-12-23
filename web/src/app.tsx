// The studio's shell (GH-134): a quiet frame with the side bar, and the open page on its own pane.
import { useEffect, useState } from "react";
import { Menu, Moon, PanelLeft, Plus, Search, Sun, X } from "lucide-react";
import type { Hello } from "../../src/studio/api.ts";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { Dot, Keys } from "@/components/studio";
import { cn } from "@/lib/utils";
import { nameOf } from "./data.ts";
import { needs } from "./home.ts";
import { Logo } from "./logo.tsx";
import { ScriptDialog, askForScript } from "./new-script.tsx";
import { PAGES, type Page, pageOf } from "./pages.ts";
import { Palette } from "./palette.tsx";
import { NowRunning } from "./pill.tsx";
import { ReelPicture } from "./picture.tsx";
import { follow, useRoute } from "./route.ts";
import { StudioData, useStudio } from "./studio-data.tsx";
import { Switcher } from "./switcher.tsx";
import { useTheme } from "./theme.ts";
import { Activity } from "./activity.tsx";
import { Checks } from "./checks.tsx";
import { Home } from "./home.tsx";
import { Notes } from "./notes.tsx";
import { Reels } from "./reels.tsx";
import { Run } from "./run.tsx";
import { Runs } from "./runs.tsx";
import { Settings } from "./settings.tsx";
import { Workspaces } from "./workspaces.tsx";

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

const FOLDED = "flow-reel-studio-folded";
const RECENT = 6;

/** How many things each page holds for the person: those that wait for them stand out. */
function useCounts(): Partial<Record<Page["screen"], { n: number; waits?: boolean }>> {
  const { views, runs, workspaces, reels, notes } = useStudio();
  const app = reels.filter(({ why }) => typeof why === "object" && "app" in why).length;
  return {
    home: { n: needs(views, runs, workspaces).length, waits: true },
    runs: { n: runs.filter(({ state }) => state === "running" || state === "queued" || state === "held").length },
    notes: { n: notes.reduce((sum, { notes: all }) => sum + all.filter(({ resolved }) => !resolved).length, 0) },
    checks: { n: app },
  };
}

export const App = () => <TooltipProvider delayDuration={300}><StudioData><Shell /></StudioData></TooltipProvider>;

function Shell() {
  const { screen, rest } = useRoute();
  const [theme] = useTheme();
  const server = useServer();
  const [folded, setFolded] = useState(() => { try { return localStorage.getItem(FOLDED) === "yes"; } catch { return false; } });
  const [searching, setSearching] = useState(false);
  const [menu, setMenu] = useState(false);
  const page = pageOf(screen);
  const fold = () => { setFolded(!folded); try { localStorage.setItem(FOLDED, folded ? "no" : "yes"); } catch { /* this page only */ } };
  useEffect(() => { document.title = `${screen === "run" ? rest.join("/") : screen === "reels" && rest.length ? nameOf(rest.slice(1).join("/")).title : page.title} · flow-reel studio`; }, [screen, rest.join("/")]);
  useEffect(() => setMenu(false), [screen, rest.join("/")]);
  return (
    <>
      <div className="flex h-dvh overflow-hidden bg-frame" onClick={follow}>
        <aside aria-label="The studio" className={cn("hidden shrink-0 flex-col md:flex", folded ? "w-16" : "w-64")}>
          <Side folded={folded} fold={fold} search={() => setSearching(true)} server={server} current={page} />
        </aside>
        {menu && <div className="fixed inset-0 z-40 flex flex-col bg-frame md:hidden">
          <Side folded={false} search={() => { setMenu(false); setSearching(true); }} server={server} current={page} close={() => setMenu(false)} />
        </div>}
        <div className="flex min-w-0 flex-1 flex-col md:py-2 md:pr-2">
          <header className="flex h-14 shrink-0 items-center gap-2 px-3 md:hidden">
            <Button variant="ghost" size="icon" aria-label="Open the menu" onClick={() => setMenu(true)}><Menu /></Button>
            <a href="/" aria-label="flow-reel studio, home"><Logo size={32} light={theme === "light"} /></a>
            <span className="title text-base">{page.title}</span>
            <Button variant="ghost" size="icon" className="ml-auto" aria-label="Search" onClick={() => setSearching(true)}><Search /></Button>
          </header>
          <main className="relative min-h-0 flex-1 overflow-auto bg-background shadow-lift-sm [scrollbar-gutter:stable] md:rounded-2xl">
            {server === "gone" && <div role="alert" className="sticky top-0 z-30 bg-fail-soft px-6 py-2.5 text-fail backdrop-blur">
              The studio stopped. Run <code className="rounded bg-fail/10 px-1">flow-reel studio</code> again to reopen it.
            </div>}
            {/* Each place starts at its top, and enters once; the settings keep what is typed from part to part. */}
            <div key={screen === "settings" ? screen : `${screen}/${rest.join("/")}`}>
              {screen === "home" ? <Home /> : screen === "run" && rest.length ? <Run rest={rest} /> : screen === "run" || screen === "runs" ? <Runs />
                : screen === "activity" ? <Activity /> : screen === "checks" ? <Checks /> : screen === "notes" ? <Notes /> : screen === "workspaces" ? <Workspaces />
                : screen === "settings" ? <Settings part={rest[0]} /> : <Reels rest={rest} />}
            </div>
          </main>
        </div>
      </div>
      <Palette open={searching} setOpen={setSearching} />
      <ScriptDialog />
      <Toaster position="bottom-right" />
    </>
  );
}

function Side({ folded, fold, search, server, current, close }: {
  folded: boolean; fold?: () => void; search: () => void; server: Hello | "gone" | undefined; current: Page; close?: () => void;
}) {
  const { chosen, everyWorkspace, everyRun, reels, refresh, toast } = useStudio();
  const [theme, toggleTheme] = useTheme();
  const { rest } = useRoute();
  const counts = useCounts();
  const recent = reels.filter(({ script }) => script.reel).sort((a, b) => Date.parse(b.script.reel!.at) - Date.parse(a.script.reel!.at)).slice(0, RECENT);
  const tip = (text: string, child: React.ReactNode) => folded ? <Tooltip><TooltipTrigger asChild>{child}</TooltipTrigger><TooltipContent side="right">{text}</TooltipContent></Tooltip> : child;
  return (
    <div className={cn("flex min-h-0 flex-1 flex-col gap-3 py-3", folded ? "items-center px-2" : "px-3")}>
      <div className={cn("flex items-center gap-2", folded ? "flex-col" : "pl-1")}>
        <a href="/" className="flex items-center gap-2" aria-label="flow-reel studio, home">
          <Logo size={36} light={theme === "light"} spinning={everyRun.some((run) => run.state === "running")} />
          {!folded && <span className="title text-base">flow-reel</span>}
        </a>
        {fold && <Button variant="ghost" size="icon-sm" className={cn(!folded && "ml-auto")} aria-label={folded ? "Unfold the side bar" : "Fold the side bar"} onClick={fold}><PanelLeft /></Button>}
        {close && <Button variant="ghost" size="icon" className="ml-auto" aria-label="Close the menu" onClick={close}><X /></Button>}
      </div>
      <Switcher workspaces={everyWorkspace} chosen={chosen} toast={toast} added={refresh} folded={folded} />
      <div className={cn("flex flex-col gap-1.5", folded && "items-center")}>
        {tip("New script", <Button size={folded ? "icon" : "default"} aria-label={folded ? "New script" : undefined} onClick={() => askForScript()}><Plus />{!folded && "New script"}</Button>)}
        {tip("Search", <button aria-label="Search" onClick={search} className={cn("flex h-9 items-center gap-2.5 rounded-lg bg-foreground/6 text-muted-foreground transition-colors hover:bg-foreground/10 hover:text-foreground", folded ? "w-9 justify-center" : "px-2.5")}>
          <Search className="size-4 shrink-0" aria-hidden />{!folded && <><span>Search</span><span className="ml-auto flex gap-1"><Keys>Ctrl K</Keys></span></>}
        </button>)}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto no-scrollbar p-0.5 -m-0.5">
        {["", "Review", "Set up"].map((group) => (
          <nav key={group} aria-label={group || "Work"} className="flex flex-col gap-0.5">
            {group && (folded ? <div aria-hidden className="mx-2 mb-2 h-px bg-border" /> : <h2 className="px-2.5 pb-1.5 text-xs text-ink-3">{group}</h2>)}
            {PAGES.filter((page) => page.group === group).map((page) => {
              const count = counts[page.screen];
              return <div key={page.screen}>{tip(page.title,
                <a href={page.href} aria-current={page === current ? "page" : undefined} aria-label={folded ? page.title : undefined}
                  className={cn("relative flex h-9 items-center gap-3 rounded-lg text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground aria-[current=page]:bg-card aria-[current=page]:font-medium aria-[current=page]:text-foreground aria-[current=page]:shadow-lift-sm",
                    folded ? "w-9 justify-center" : "px-2.5")}>
                  <page.icon className="size-4 shrink-0" strokeWidth={1.75} aria-hidden />
                  {!folded && page.title}
                  {!!count?.n && (folded ? <span className={cn("absolute top-1 right-1 size-2 rounded-full", count.waits ? "bg-you" : "bg-ink-3")} />
                    : <span className={cn("ml-auto text-xs", count.waits ? "rounded-full bg-you px-1.5 py-px font-semibold text-on-you" : "text-ink-3")} aria-label={count.waits ? `${count.n} need you` : `${count.n}`}>{count.n}</span>)}
                </a>)}</div>;
            })}
          </nav>
        ))}
        {!folded && recent.length > 0 && <nav aria-label="Latest reels" className="flex flex-col gap-0.5 [@media(max-height:1060px)]:[&>a:nth-of-type(n+4)]:hidden [@media(max-height:860px)]:hidden">
          <h2 className="px-2.5 pb-1.5 text-xs text-ink-3">Latest reels</h2>
          {recent.map((item) => {
            const path = `/reels/${item.workspace.slug}/${item.script.name}`;
            return <a key={path} href={path} title={item.script.name} aria-current={current.screen === "reels" && path === `/reels/${rest.join("/")}` ? "page" : undefined}
              className="flex h-9 items-center gap-2.5 rounded-lg px-2 text-muted-foreground transition-colors hover:bg-foreground/5 hover:text-foreground aria-[current=page]:text-foreground">
              <ReelPicture item={item} still className="h-5 w-9 shrink-0 rounded-[4px]" /><span className="truncate text-[0.8125rem]">{nameOf(item.script.name).title}</span></a>;
          })}
        </nav>}
      </div>
      <NowRunning folded={folded} />
      <div className={cn("flex items-center gap-2 text-xs text-ink-3", folded ? "flex-col" : "pl-2.5")}>
        <Dot tone={server === "gone" ? "fail" : server ? "run" : "wait"} />
        {!folded && <span className="truncate">{server === "gone" ? "Stopped" : server ? `flow-reel ${server.version}` : "Connecting"}</span>}
        <Tooltip>
          <TooltipTrigger asChild><Button variant="ghost" size="icon-sm" className={cn(!folded && "ml-auto")} aria-label={theme === "dark" ? "Switch to light" : "Switch to dark"} onClick={toggleTheme}>{theme === "dark" ? <Sun /> : <Moon />}</Button></TooltipTrigger>
          <TooltipContent>{theme === "dark" ? "Light" : "Dark"}</TooltipContent>
        </Tooltip>
      </div>
    </div>
  );
}
