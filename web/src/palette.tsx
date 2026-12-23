// Ctrl+K: every page, reel, run and workspace, and what can be done from anywhere, a few letters away. A script's full path
// opens that script.
import { useEffect, useState } from "react";
import { Clapperboard, FilePlus2, FileSearch, LayoutGrid, Moon, Play, Sun } from "lucide-react";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Dot, Keys, WorkspaceMark, toneOf } from "@/components/studio";
import { nameOf, shown, when } from "./data.ts";
import { askForScript, openByPath } from "./new-script.tsx";
import { PAGES } from "./pages.ts";
import { chooseProject } from "./project.ts";
import { ReelPicture } from "./picture.tsx";
import { navigate } from "./route.ts";
import { useStudio } from "./studio-data.tsx";
import { useTheme } from "./theme.ts";

const RUNS = 30;

export function Palette({ open, setOpen }: { open: boolean; setOpen: (open: boolean) => void }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "k" || !(event.metaKey || event.ctrlKey)) return;
      event.preventDefault();
      setOpen(!open);
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent showCloseButton={false} className="top-[14vh] translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-2xl">
        <DialogTitle className="sr-only">Search the studio</DialogTitle>
        <DialogDescription className="sr-only">Pages, reels, runs, workspaces and actions</DialogDescription>
        <Results close={() => setOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Results({ close }: { close: () => void }) {
  const { everyReel, everyRun, everyWorkspace, titles, toast } = useStudio();
  const [theme, toggleTheme] = useTheme();
  const [typed, setTyped] = useState("");
  const isPath = /^[/~].*\.reel\.ts$/.test(typed.trim());
  const go = (path: string) => () => { close(); navigate(path); };
  // The kit's item ends with a check mark that would hold the right edge.
  const row = "h-11 gap-3 px-3 [&>[data-slot=command-check]]:hidden";
  return (
    <Command loop className="rounded-2xl! p-0 [&_[data-slot=command-input-wrapper]]:border-b [&_[data-slot=command-input-wrapper]]:p-0 [&_[data-slot=input-group]]:h-14! [&_[data-slot=input-group]]:rounded-none! [&_[data-slot=input-group]]:border-0 [&_[data-slot=input-group]]:bg-transparent! [&_[data-slot=input-group]]:px-2 [&_[data-slot=input-group]]:ring-0!">
      <CommandInput value={typed} onValueChange={setTyped} placeholder="Search reels, runs, pages and actions" className="text-base" />
      <CommandList className="max-h-[56vh] p-1.5">
        <CommandEmpty className="py-10 text-muted-foreground">Nothing matches</CommandEmpty>
        {isPath && <CommandGroup forceMount heading="Script">
          <CommandItem forceMount value={typed} className={row} onSelect={() => { close(); openByPath(typed).catch((error: Error) => toast(error.message)); }}><FileSearch />Open this script</CommandItem>
        </CommandGroup>}
        <CommandGroup heading="Pages">
          {PAGES.map(({ screen, href, title, icon: Icon, about }) => <CommandItem key={screen} value={`page ${title} ${about}`} className={row} onSelect={go(href)}>
            <Icon />{title}<span className="ml-auto truncate pl-4 text-xs text-ink-3">{about}</span></CommandItem>)}
        </CommandGroup>
        <CommandGroup heading="Do">
          <CommandItem value="new script reel create" className={row} onSelect={() => { close(); askForScript(); }}><FilePlus2 />New script</CommandItem>
          <CommandItem value="open a script by its path" className={row} onSelect={() => { close(); askForScript("open"); }}><FileSearch />Open a script by its path</CommandItem>
          <CommandItem value="theme dark light switch" className={row} onSelect={() => { toggleTheme(); close(); }}>{theme === "dark" ? <Sun /> : <Moon />}{theme === "dark" ? "Light theme" : "Dark theme"}</CommandItem>
        </CommandGroup>
        <CommandGroup heading="Reels">
          {everyReel.map((item) => {
            const { title, folder } = nameOf(item.script.name);
            return <CommandItem key={`${item.workspace.id}/${item.script.name}`} value={`reel ${item.script.name} ${item.workspace.title} ${item.workspace.id}`} className={row}
              onSelect={go(`/reels/${item.workspace.slug}/${item.script.name}`)}>
              {typed && item.script.reel ? <ReelPicture item={item} still className="h-7 w-12 shrink-0 rounded" /> : <Clapperboard />}
              <span className="truncate">{title}{folder && <span className="text-ink-3"> in {folder}</span>}</span>
              <span className="ml-auto shrink-0 pl-4 text-xs text-ink-3">{item.workspace.title}</span></CommandItem>;
          })}
        </CommandGroup>
        <CommandGroup heading="Workspaces">
          <CommandItem value="workspace all workspaces" className={row} onSelect={() => { close(); chooseProject(""); }}><LayoutGrid />All workspaces</CommandItem>
          {everyWorkspace.map((one) => <CommandItem key={one.id} value={`workspace ${one.title} ${one.slug} ${one.id}`} className={row} onSelect={() => { close(); chooseProject(one.id); }}>
            <WorkspaceMark title={one.title} className="size-5 text-[10px]" />{one.title}<span className="ml-auto truncate pl-4 text-xs text-ink-3">{one.root}</span></CommandItem>)}
        </CommandGroup>
        <CommandGroup heading="Latest runs">
          {everyRun.slice().sort((a, b) => Date.parse(b.startedAt) - Date.parse(a.startedAt)).slice(0, RUNS).map((run) => (
            <CommandItem key={run.id} value={`run ${run.id} ${run.script} ${titles.get(run.workspace)}`} className={row} onSelect={go(`/run/${run.id}`)}>
              <Play /><span className="shrink-0 tabular">{run.id}</span><span className="truncate text-ink-3">{nameOf(run.script).title}</span>
              <span className="ml-auto flex shrink-0 items-center gap-2 pl-4 text-xs text-ink-3"><Dot tone={toneOf(shown(run))} />{when(run.startedAt)}</span></CommandItem>))}
        </CommandGroup>
      </CommandList>
      <p aria-hidden className="flex items-center gap-2 border-t border-border px-4 py-2.5 text-xs text-ink-3 max-md:hidden">
        <Keys>↑</Keys><Keys>↓</Keys> move <Keys>Enter</Keys> opens <Keys>Esc</Keys> closes
      </p>
    </Command>
  );
}
