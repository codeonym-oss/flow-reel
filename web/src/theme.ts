// Dark or light (GH-109 decision 006): dark unless the person switched, remembered in this browser. Every component that
// reads it is told when it changes.
import { useSyncExternalStore } from "react";

export type Theme = "dark" | "light";
const KEY = "flow-reel-studio-theme";
const CHANGED = "flow-reel-theme";

function stored(): Theme {
  try { return localStorage.getItem(KEY) === "light" ? "light" : "dark"; } catch { return "dark"; }
}

/** Sets the page's theme before the first paint. */
export const applyStoredTheme = () => { document.documentElement.dataset.theme = stored(); };

const current = (): Theme => (document.documentElement.dataset.theme === "light" ? "light" : "dark");
const subscribe = (changed: () => void) => { addEventListener(CHANGED, changed); return () => removeEventListener(CHANGED, changed); };

export function useTheme(): [Theme, () => void] {
  const theme = useSyncExternalStore(subscribe, current);
  const toggle = () => {
    const next: Theme = theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem(KEY, next); } catch { /* the choice lasts this page only */ }
    dispatchEvent(new Event(CHANGED));
  };
  return [theme, toggle];
}
