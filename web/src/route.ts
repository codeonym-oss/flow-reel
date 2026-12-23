// The studio's address: each screen has its own path (/, /reels, /run/<run>, ...), so the back button and a reload work.
import { type MouseEvent, useEffect, useState } from "react";
import { SCREENS, type Screen } from "../../src/studio/api.ts";

export interface Route { screen: Screen; rest: string[] }

export function parseRoute(pathname: string): Route {
  const [first, ...rest] = pathname.split("/").filter(Boolean).map(decodeURIComponent);
  const screen = (SCREENS as readonly string[]).includes(first ?? "") ? first as Screen : "home";
  return { screen, rest: screen === first ? rest : [] };
}

export function navigate(path: string) {
  if (path === location.pathname + location.search) return;
  history.pushState(null, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
}

export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.pathname));
  useEffect(() => {
    const changed = () => setRoute(parseRoute(location.pathname));
    addEventListener("popstate", changed);
    return () => removeEventListener("popstate", changed);
  }, []);
  return route;
}

/** The address's query, where a screen keeps its filters, so a reload, a bookmark and the back button bring them back. A
 * change replaces the address: the back button leaves the screen, not the last filter. */
export function useSearch(): [URLSearchParams, (changes: Record<string, string | undefined>) => void] {
  const [search, setSearch] = useState(() => location.search);
  useEffect(() => {
    const changed = () => setSearch(location.search);
    addEventListener("popstate", changed);
    return () => removeEventListener("popstate", changed);
  }, []);
  const set = (changes: Record<string, string | undefined>) => {
    const next = new URLSearchParams(location.search);
    for (const [key, value] of Object.entries(changes)) if (value) next.set(key, value); else next.delete(key);
    history.replaceState(null, "", `${location.pathname}${next.size ? `?${next}` : ""}`);
    dispatchEvent(new PopStateEvent("popstate"));
  };
  return [new URLSearchParams(search), set];
}

/** A link inside the studio: it changes the screen without reloading the page. */
export function follow(event: MouseEvent) {
  const link = (event.target as Element).closest("a");
  if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const href = link.getAttribute("href");
  if (!href?.startsWith("/") || link.target || link.hasAttribute("download")) return;
  event.preventDefault();
  navigate(href);
}
