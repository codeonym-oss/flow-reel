// The studio's pages, in the groups the side bar shows them: what you make, what you look over, and what you set up.
import { Activity, Clapperboard, FolderKanban, House, type LucideIcon, MessageSquareText, Play, Settings2, ShieldCheck } from "lucide-react";
import type { Screen } from "../../src/studio/api.ts";

export interface Page { screen: Screen; href: string; title: string; icon: LucideIcon; group: "" | "Review" | "Set up"; about: string }

export const PAGES: Page[] = [
  { screen: "home", href: "/", title: "Home", icon: House, group: "", about: "What needs you, and what is new" },
  { screen: "reels", href: "/reels", title: "Reels", icon: Clapperboard, group: "", about: "Every reel and script" },
  { screen: "runs", href: "/runs", title: "Runs", icon: Play, group: "", about: "What is going on, and the history" },
  { screen: "notes", href: "/notes", title: "Notes", icon: MessageSquareText, group: "Review", about: "Your remarks on every reel" },
  { screen: "checks", href: "/checks", title: "Checks", icon: ShieldCheck, group: "Review", about: "Which reels still match their app" },
  { screen: "activity", href: "/activity", title: "Activity", icon: Activity, group: "Review", about: "Runs over time, and where the time goes" },
  { screen: "workspaces", href: "/workspaces", title: "Workspaces", icon: FolderKanban, group: "Set up", about: "Your projects, and the disk they use" },
  { screen: "settings", href: "/settings", title: "Settings", icon: Settings2, group: "Set up", about: "Voice, keys, brand, checks and limits" },
];
/** The page a screen belongs to: a run's page is under Runs. */
export const pageOf = (screen: Screen) => PAGES.find((page) => page.screen === (screen === "run" ? "runs" : screen))!;
