// When Home was last opened (GH-156 decision 002), so it can mark what happened since; kept in the data folder.
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { writeDurable } from "../host/files.ts";
import type { Seen } from "./api.ts";

const FILE = "seen.json";

function readSeen(data: string): Seen {
  try {
    const { home } = JSON.parse(readFileSync(join(data, FILE), "utf8")) as Partial<Seen>;
    return typeof home === "string" && !Number.isNaN(Date.parse(home)) ? { home } : {};
  } catch { return {}; }
}

/** Home is seen now; what it was seen at before. */
export function seeHome(data: string, now = new Date()): Seen {
  const before = readSeen(data);
  mkdirSync(data, { recursive: true });
  writeDurable(join(data, FILE), `${JSON.stringify({ home: now.toISOString() } satisfies Seen)}\n`);
  return before;
}
