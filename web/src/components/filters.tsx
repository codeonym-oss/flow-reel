// The row of filters above a list: a search box, states with their counts, and choices such as Group by and Sort. Every
// list of the studio filters with these, and keeps what is chosen in the address (`useSearch`).
import { type ReactNode, useEffect, useRef } from "react";
import { ChevronDown, Search, X, type LucideIcon } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Keys } from "@/components/studio";
import { cn } from "@/lib/utils";

/** The search and the choices on one line, the states under them. It stays at the top of the pane while its list scrolls. */
export function Toolbar({ children, className }: { children: ReactNode; className?: string }) {
  return <div role="search" className={cn("sticky top-0 z-20 -mx-2 flex flex-wrap items-center gap-x-2 gap-y-3 bg-background px-2 py-3", className)}>{children}</div>;
}

/** `/` goes to it, Esc empties it. */
export function SearchBox({ value, onChange, placeholder, className }: { value: string; onChange: (value: string) => void; placeholder: string; className?: string }) {
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || (event.target as Element).closest("input, textarea, [contenteditable=true], [role=dialog]")) return;
      event.preventDefault();
      box.current?.focus();
    };
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className={cn("relative w-full sm:w-64", className)}>
      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
      <Input ref={box} type="text" aria-label={placeholder} placeholder={placeholder} value={value} spellCheck={false} className="bg-card pr-9 pl-9"
        onChange={(event) => onChange(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") { onChange(""); box.current?.blur(); } }} />
      {value ? <button aria-label="Empty the search" onClick={() => onChange("")} className="absolute top-1/2 right-2 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-3 hover:bg-accent hover:text-foreground"><X className="size-3.5" /></button>
        : <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 max-sm:hidden"><Keys>/</Keys></span>}
    </div>
  );
}

export interface Option { key: string; label: string; count?: number; tone?: "fail" | "now" | "run" }

/** One of a few states, side by side, each with how many it holds; one that holds none is left out unless it is chosen. */
export function Segments({ label, options, value, onChange }: { label: string; options: Option[]; value: string; onChange: (key: string) => void }) {
  return (
    <div role="group" aria-label={label} className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg bg-raised/70 p-0.5 no-scrollbar">
      {options.filter(({ count, key }) => count !== 0 || key === value || key === "").map(({ key, label, count, tone }) => (
        <button key={key} aria-pressed={key === value} onClick={() => onChange(key)}
          className="flex h-8 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.8125rem] whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground aria-pressed:bg-card aria-pressed:font-medium aria-pressed:text-foreground aria-pressed:shadow-lift-sm">
          {tone && <span aria-hidden className={cn("size-1.5 rounded-full", tone === "fail" ? "bg-fail" : tone === "now" ? "bg-you" : "bg-run")} />}
          {label}
          {count !== undefined && <span className="text-xs text-ink-3">{count}</span>}
        </button>
      ))}
    </div>
  );
}

/** A choice in a menu, its name and what is chosen on its button: "Group: State". `idle` is the value that filters nothing. */
export function Choice({ label, icon: Icon, options, value, onChange, idle }: {
  label: string; icon?: LucideIcon; options: Record<string, string> | [string, string][]; value: string; onChange: (key: string) => void; idle?: string;
}) {
  const list = Array.isArray(options) ? options : Object.entries(options);
  const chosen = list.find(([key]) => key === value)?.[1];
  const set = idle !== undefined && value !== idle;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button aria-label={`${label}: ${chosen}`} className={cn("flex h-9 max-w-64 shrink-0 items-center gap-2 rounded-lg px-3 text-[0.8125rem] text-muted-foreground transition-colors hover:bg-accent hover:text-foreground aria-expanded:bg-accent",
          set && "bg-card font-medium text-foreground shadow-lift-sm")}>
          {Icon && <Icon className="size-4 text-ink-3" aria-hidden />}
          <span className="truncate">{set ? chosen : <>{label}{idle === undefined && <span className="text-foreground">: {chosen}</span>}</>}</span>
          <ChevronDown className="size-3.5 shrink-0 text-ink-3" aria-hidden />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-auto min-w-48">
        <DropdownMenuRadioGroup value={value} onValueChange={onChange}>
          {list.map(([key, text]) => <DropdownMenuRadioItem key={key} value={key}>{text}</DropdownMenuRadioItem>)}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** What a filter that leaves nothing shows, and the way back. */
export function NothingLeft({ what, clear }: { what: string; clear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 py-16 text-center">
      <p className="text-muted-foreground">No {what} match these filters</p>
      <button onClick={clear} className="text-sm font-medium underline decoration-input underline-offset-4 hover:decoration-foreground">Clear the filters</button>
    </div>
  );
}
