// Notes on a reel (GH-185, story decisions 002 and 003): a person's remarks at moments of a reel's versions, kept in the
// data folder, and the request that hands the open ones to an agent.
import { existsSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix, relative, sep } from "node:path";
import { knownWorkspaces, localSlug, workspaceDir } from "../host/data.ts";
import { writeDurable } from "../host/files.ts";
import type { NoteView, NotedReel, NotesView } from "./api.ts";
import { scriptOf, workspaceOf } from "./scripts.ts";
import { made } from "./versions.ts";
import { Refused } from "./workspaces.ts";

interface Note { id: number; ms: number; text: string; at: string; run?: number; step?: { number: number; comment?: string }; resolved?: string }
interface NotesFile { version: 1; next: number; notes: Note[] }

const LONGEST = 2000;
const fileOf = (data: string, id: string, name: string) => join(workspaceDir(data, id), "notes", `${name}.json`);

function readNotes(file: string): NotesFile {
  if (!existsSync(file)) return { version: 1, next: 1, notes: [] };
  const read = JSON.parse(readFileSync(file, "utf8")) as NotesFile;
  if (read.version !== 1) throw new Error(`${file} isn't a notes file this flow-reel reads`);
  return read;
}

function write(file: string, notes: NotesFile): void {
  mkdirSync(dirname(file), { recursive: true });
  writeDurable(file, `${JSON.stringify(notes, null, 2)}\n`);
}

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** A script's notes, open first, each with the version it was written on, and the request for the open ones. */
export function notesOf(data: string, id: string, name: string): NotesView {
  const { known, workspace } = workspaceOf(data, id);
  const script = scriptOf(workspace, name);
  const versions = made(data, id, name);
  const number = (run?: number) => versions.find(({ tracked }) => tracked.number === run)?.number;
  const newest = versions.at(-1)?.number;
  const notes = readNotes(fileOf(data, id, name)).notes.map((note): NoteView => {
    const version = number(note.run);
    return { id: note.id, ms: note.ms, text: note.text, at: note.at, ...(note.step ? { step: note.step } : {}),
      ...(version ? { version, run: `${localSlug(known)}/${note.run}` } : {}), ...(note.resolved ? { resolved: note.resolved } : {}) };
  }).sort((a, b) => Number(!!a.resolved) - Number(!!b.resolved) || a.ms - b.ms);
  const open = notes.filter(({ resolved }) => !resolved);
  return { notes, ...(newest ? { version: newest } : {}), ...(open.length ? { request: handOver(posix.join(workspace.config.scripts, script.path), open, newest) } : {}) };
}

/** Every reel's notes, in every workspace; a script that is gone, or a workspace whose folder is, is left out. */
export function allNotes(data: string): NotedReel[] {
  return knownWorkspaces(data).flatMap(({ id }) => {
    const folder = join(workspaceDir(data, id), "notes");
    if (!existsSync(folder)) return [];
    return readdirSync(folder, { recursive: true, withFileTypes: true }).filter((file) => file.isFile() && file.name.endsWith(".json")).flatMap((file) => {
      const name = relative(folder, join(file.parentPath, file.name)).split(sep).join("/").slice(0, -".json".length);
      try {
        const view = notesOf(data, id, name);
        return view.notes.length ? [{ workspace: id, name, ...view }] : [];
      } catch (error) { if (error instanceof Refused) return []; throw error; }
    });
  });
}

/** The open notes as one request to an agent (story decision 003). */
export function handOver(path: string, open: NoteView[], newest?: number): string {
  const lines = open.map((note, i) => {
    const step = note.step ? `, step ${note.step.number}${note.step.comment ? ` ("${note.step.comment}")` : ""}` : "";
    const older = note.version && newest && note.version !== newest ? ` (written on version ${note.version})` : "";
    return `${i + 1}. At ${clock(note.ms)}${step}${older}: ${note.text}`;
  });
  return [`Review notes on the reel of ${path}${newest ? ` (version ${newest})` : ""}. Change the script for each note, keep the rest as it is, then compose it again with flow-reel:`,
    "", ...lines, ""].join("\n");
}

/** Writes a note at `ms` of the reel in the output folder: of its version when this computer made it (decision 001). */
export function addNote(data: string, id: string, name: string, ms: number, text: string, now = new Date()): NoteView {
  const { workspace } = workspaceOf(data, id);
  scriptOf(workspace, name);
  const said = text.trim();
  if (!said) throw new Refused(400, "a note needs some text");
  if (said.length > LONGEST) throw new Refused(400, `a note is ${LONGEST} characters at most`);
  if (!Number.isFinite(ms) || ms < 0) throw new Refused(400, "ms is a time in the reel, from 0");
  const folder = join(workspace.root, workspace.config.output, `${name}.reel`);
  if (!existsSync(join(folder, "transcript.json"))) throw new Refused(404, `${name} has no reel to note yet`);
  const shown = JSON.parse(readFileSync(join(folder, "manifest.json"), "utf8")) as { script?: { sha256?: string } };
  const version = [...made(data, id, name)].reverse().find(({ reel }) => {
    try { return (JSON.parse(readFileSync(join(reel, "manifest.json"), "utf8")) as { script?: { sha256?: string } }).script?.sha256 === shown.script?.sha256; }
    catch { return false; }
  });
  const transcript = JSON.parse(readFileSync(join(folder, "transcript.json"), "utf8")) as
    { steps: { index: number; comment?: string; startMs: number; endMs: number }[] };
  const steps = transcript.steps.filter(({ startMs }) => startMs <= ms);
  const at = steps.at(-1);
  const file = fileOf(data, id, name);
  const notes = readNotes(file);
  const note: Note = { id: notes.next, ms: Math.round(ms), text: said, at: now.toISOString(),
    ...(version ? { run: version.tracked.number } : {}),
    ...(at ? { step: { number: at.index + 1, ...(at.comment?.trim() ? { comment: at.comment } : {}) } } : {}) };
  write(file, { version: 1, next: notes.next + 1, notes: [...notes.notes, note] });
  return notesOf(data, id, name).notes.find((one) => one.id === note.id)!;
}

/** Resolves a note, or opens it again. */
export function resolveNote(data: string, id: string, name: string, note: number, resolved: boolean, now = new Date()): NoteView {
  workspaceOf(data, id);
  const file = fileOf(data, id, name);
  const notes = readNotes(file);
  const found = notes.notes.find((one) => one.id === note);
  if (!found) throw new Refused(404, `${name} has no note ${note}`);
  if (resolved) found.resolved = now.toISOString(); else delete found.resolved;
  write(file, notes);
  return notesOf(data, id, name).notes.find((one) => one.id === note)!;
}
