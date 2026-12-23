// A reel as a picture: its still, loaded when it comes into view. Moving the pointer across it skims the reel, under a
// playhead.
import { type PointerEvent, useEffect, useRef, useState } from "react";
import { Film } from "lucide-react";
import { cn } from "@/lib/utils";
import { length } from "./data.ts";
import type { ReelItem } from "./reels.ts";
import { stillOf } from "./stills.ts";

/** A reel's file; with `run`, the file of that version (GH-184). */
export const reelUrl = (workspace: string, name: string, path: string, run?: string) =>
  `/api/reel-file?workspace=${encodeURIComponent(workspace)}&name=${encodeURIComponent(name)}&path=${encodeURIComponent(path)}${run ? `&run=${encodeURIComponent(run)}` : ""}`;

export function ReelPicture({ item: { workspace, script }, className, still = false }: { item: ReelItem; className?: string; still?: boolean }) {
  const reel = script.reel, src = reelUrl(workspace.id, script.name, "video.mp4");
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [picture, setPicture] = useState<string>();
  const [at, setAt] = useState<number>();
  /** The skimmed video has a frame to show; until then the still stays. */
  const [skims, setSkims] = useState(false);
  useEffect(() => {
    if (!reel || !box.current) return;
    let gone = false;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) return;
      seen.disconnect();
      void stillOf(src, reel.at, reel.ms).then((url) => { if (!gone) setPicture(url); });
    }, { rootMargin: "200px" });
    seen.observe(box.current);
    return () => { gone = true; seen.disconnect(); };
  }, [src, reel?.at]);
  const skim = (event: PointerEvent) => {
    if (still || !reel || event.pointerType !== "mouse") return;
    const frame = event.currentTarget.getBoundingClientRect();
    const share = Math.min(0.99, Math.max(0, (event.clientX - frame.left) / frame.width));
    setAt(share);
    // A seek that is under way ends first: the next move asks again.
    if (video.current && !video.current.seeking) video.current.currentTime = share * reel.ms / 1000;
  };
  return (
    <div ref={box} onPointerMove={skim} onPointerLeave={() => { setAt(undefined); setSkims(false); }} className={cn("relative aspect-video overflow-hidden bg-[#0d0e11]", className)}>
      {!reel && <Film className="absolute inset-0 m-auto size-6 max-h-1/2 text-white/25" strokeWidth={1.5} aria-hidden />}
      {picture && <img src={picture} alt="" className="absolute inset-0 size-full object-cover duration-300 animate-in fade-in" />}
      {at !== undefined && <video ref={video} src={src} preload="auto" muted playsInline tabIndex={-1} aria-hidden="true" onSeeked={() => setSkims(true)}
        className={cn("absolute inset-0 size-full object-cover", !skims && "opacity-0")} />}
      {at !== undefined && <i aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 bg-you shadow-[0_0_0_1px_rgb(0_0_0/.35)]" style={{ left: `${at * 100}%` }} />}
      {reel && !still && <span className="frame-chip pointer-events-none absolute right-2 bottom-2">{length(at === undefined ? reel.ms : at * reel.ms)}</span>}
    </div>
  );
}
