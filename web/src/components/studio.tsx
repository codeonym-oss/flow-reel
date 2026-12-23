// The studio's own parts, built on shadcn/ui: a page's header, a section, a notice, a state as a badge, a workspace's
// mark and a figure. Every screen uses them, so the screens read alike.
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { AlertTriangle, Info } from "lucide-react";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

/** A screen's body: one column, as wide as the screen allows. */
export function Screen({ children, className, label }: { children: ReactNode; className?: string; label?: string }) {
  return (
    <section aria-labelledby={label ?? "screen-title"}
      className={cn("mx-auto flex w-full max-w-[1360px] flex-col gap-8 px-4 pt-6 pb-20 duration-300 ease-out animate-in fade-in slide-in-from-bottom-1 sm:px-6 lg:px-10 lg:pt-8", className)}>
      {children}
    </section>
  );
}

/** A screen's name, a few words beside it, and what can be done with all of it. */
export function PageHeader({ title, note, description, actions, eyebrow, children }: {
  title: ReactNode; note?: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode; children?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          {eyebrow && <div className="flex min-w-0 items-center gap-2 text-[0.8125rem] text-muted-foreground">{eyebrow}</div>}
          <div className="flex min-w-0 items-baseline gap-3">
            <h1 id="screen-title" className="title truncate text-[1.75rem] leading-9">{title}</h1>
            {note && <span className="shrink-0 text-muted-foreground">{note}</span>}
          </div>
          {description && <p className="max-w-2xl text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export function Section({ title, count, description, actions, children, className }: {
  title: ReactNode; count?: number; description?: ReactNode; actions?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3", className)}>
      <div className="flex min-h-8 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="title text-base">{title}{count !== undefined && <span className="ml-2 font-normal tracking-normal text-ink-3">{count}</span>}</h2>
        {description && <span className="text-[0.8125rem] text-muted-foreground">{description}</span>}
        {actions && <div className="ml-auto flex items-center gap-2">{actions}</div>}
      </div>
      {children}
    </section>
  );
}

/** The way to the whole of what a part of a page shows. */
export const More = ({ href, children }: { href: string; children: ReactNode }) =>
  <a href={href} className="rounded-md text-[0.8125rem] text-muted-foreground transition-colors hover:text-foreground">{children}</a>;

/** A line that says something went wrong, or needs a look. */
export function Notice({ tone = "fail", children, action, className }: { tone?: "fail" | "now" | "info"; children: ReactNode; action?: ReactNode; className?: string }) {
  const Icon = tone === "info" ? Info : AlertTriangle;
  return (
    <div role={tone === "fail" ? "alert" : "status"} className={cn("flex items-start gap-3 rounded-xl px-4 py-3 text-sm",
      tone === "fail" ? "bg-fail-soft text-fail" : tone === "now" ? "bg-now-soft text-foreground" : "bg-raised/70 text-muted-foreground", className)}>
      <Icon className={cn("mt-0.5 size-4 shrink-0", tone === "now" && "text-now")} aria-hidden />
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">{children}</div>
      {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
    </div>
  );
}

export type Tone = "run" | "live" | "now" | "fail" | "muted" | "wait";

/** The tone of a run's or a reel's state. */
export function toneOf(state: string): Tone {
  switch (state) {
    case "running": return "live";
    case "done": case "current": return "run";
    case "held": case "stopped": case "changed": case "resumable": return "now";
    case "failed": return "fail";
    case "queued": case "waiting": return "wait";
    default: return "muted";
  }
}

export function Dot({ tone, className }: { tone: Tone; className?: string }) {
  return (
    <span aria-hidden className={cn("relative inline-flex size-2 shrink-0 rounded-full",
      tone === "run" || tone === "live" ? "bg-run" : tone === "now" ? "bg-you" : tone === "fail" ? "bg-fail" : tone === "wait" ? "border border-dashed border-ink-3" : "bg-ink-3",
      className)}>
      {tone === "live" && <span className="absolute inset-0 animate-ping rounded-full bg-run opacity-60 motion-reduce:hidden" />}
    </span>
  );
}

/** A state as a small badge with its dot. */
export function StateBadge({ tone, children, className, title }: { tone: Tone; children: ReactNode; className?: string; title?: string }) {
  const variant = tone === "run" || tone === "live" ? "run" : tone === "now" ? "now" : tone === "fail" ? "fail" : "muted";
  return (
    <Badge variant={variant} title={title} className={cn("max-w-full gap-1.5 font-normal", className)}>
      <Dot tone={tone} />
      <span className="truncate">{children}</span>
    </Badge>
  );
}

/** A workspace's mark: its initial in a tile. */
export function WorkspaceMark({ title, className, muted }: { title: string; className?: string; muted?: boolean }) {
  return (
    <span aria-hidden className={cn("grid size-6 shrink-0 place-items-center rounded-md bg-raised text-[11px] font-semibold text-ink-2",
      muted && "opacity-50", className)}>
      {title.trim().charAt(0).toUpperCase() || "?"}
    </span>
  );
}

/** A number with what it counts, for a row of figures. */
export function Figure({ label, value, icon: Icon, className }: { label: ReactNode; value: ReactNode; icon?: LucideIcon; className?: string }) {
  return (
    <div className={cn("flex min-w-0 flex-col gap-1 px-4 py-3", className)}>
      <span className="flex items-center gap-1.5 eyebrow">{Icon && <Icon className="size-3.5" aria-hidden />}{label}</span>
      <span className="truncate title text-lg tabular">{value}</span>
    </div>
  );
}

/** Keys as the keyboard shows them. */
export function Keys({ children }: { children: ReactNode }) {
  return <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] bg-raised px-1.5 font-sans text-[11px] font-medium text-muted-foreground">{children}</kbd>;
}

/** A big figure with what it counts, and a line about it. */
export function Stat({ label, value, line, tone }: { label: ReactNode; value: ReactNode; line?: ReactNode; tone?: "fail" }) {
  return (
    <div className="flex min-w-0 flex-col gap-1 p-5">
      <span className="text-[0.8125rem] text-muted-foreground">{label}</span>
      <span className={cn("title text-2xl leading-9 whitespace-nowrap sm:text-[1.75rem]", tone === "fail" && "text-fail")}>{value}</span>
      {line && <span className="truncate text-xs text-ink-3">{line}</span>}
    </div>
  );
}

/** Asks before something that does a lot or can't be undone. */
export function Ask({ open, close, title, children, yes, no = "Cancel", danger, busy, act }: {
  open: boolean; close: () => void; title: ReactNode; children: ReactNode; yes: ReactNode; no?: string; danger?: boolean; busy?: boolean; act: () => void;
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) close(); }}>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{children}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{no}</AlertDialogCancel>
          <AlertDialogAction variant={danger ? "destructive" : "default"} disabled={busy} onClick={(event) => { event.preventDefault(); act(); }}>{yes}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
