// The project the top bar's switcher has chosen (GH-153 decision 001): a workspace's id, or "" for all projects, kept in
// this browser. Every component that reads it is told when it changes.
import { useEffect, useState } from "preact/hooks";

const KEY = "flow-reel-studio-project";
const CHANGED = "flow-reel-project";

function stored(): string {
  try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; }
}

export function chooseProject(id: string) {
  try { localStorage.setItem(KEY, id); } catch { /* the choice lasts this page only */ }
  current = id;
  dispatchEvent(new Event(CHANGED));
}

let current = stored();

/** The chosen workspace's id, or "" for all projects. */
export function useProject(): string {
  const [id, setId] = useState(current);
  useEffect(() => {
    const changed = () => setId(current);
    addEventListener(CHANGED, changed);
    return () => removeEventListener(CHANGED, changed);
  }, []);
  return id;
}
