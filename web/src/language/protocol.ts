// What the script editor asks its language service worker, and what it answers (GH-259).

export interface Completion { name: string; kind: string; sortText: string; insertText?: string }
export interface Problem { from: number; to: number; message: string; severity: "error" | "warning" | "info" }
export interface Hover { from: number; to: number; signature: string; docs: string }

export type Ask =
  | { id: number; kind: "update"; text: string }
  | { id: number; kind: "complete"; text: string; at: number }
  | { id: number; kind: "explain"; at: number; name: string }
  | { id: number; kind: "hover"; text: string; at: number }
  | { id: number; kind: "check"; text: string };

export type Answer = { id: number; result: unknown } | { id: number; error: string };
