// Exports (GH-186, story decision 004): files made from a reel, written beside it in the output folder as
// `<script>.<format>`, never inside it. Markdown for the docs: the video and what is said, timed.
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, join, posix, relative } from "node:path";
import { exportFile as fileOf } from "../workspace/workspace.ts";
import { localSlug } from "../host/data.ts";
import { slashes, writeDurable } from "../host/files.ts";
import { trackedRuns } from "../host/tracker.ts";
import { isEnded } from "../run/machine.ts";
import type { ExportsView } from "./api.ts";
import { reelFolderOf, scriptOf, workspaceOf } from "./scripts.ts";
import { Refused } from "./workspaces.ts";

interface Transcript { video: { file: string; durationMs: number }; steps: { comment?: string; startMs: number }[] }

const clock = (ms: number) => `${Math.floor(ms / 60_000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
/** A comment as Markdown text: one line, nothing in it read as HTML or Markdown. */
const text = (said: string) => said.replace(/\s+/g, " ").trim().replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
  .replace(/[\\`*_[\]#|]/g, "\\$&");

/** The Markdown of a reel whose folder is `reel` (a name beside the file), made from the script at `script`. */
export function markdown(name: string, script: string, reel: string, transcript: Transcript, captions: boolean): string {
  const said = transcript.steps.filter(({ comment }) => comment?.trim()).map(({ comment, startMs }) => `- **${clock(startMs)}** ${text(comment!)}`);
  return [`<!-- Exported by flow-reel from ${script}. Exporting again replaces this file. -->`, `# ${text(name)}`, "",
    `<video src="${reel}/${transcript.video.file}" controls width="960">`,
    ...(captions ? [`  <track src="${reel}/captions.vtt" kind="captions" label="Captions" default>`] : []), "</video>", "",
    `[Watch the video](${reel}/${transcript.video.file}) (${clock(transcript.video.durationMs)})`,
    ...(said.length ? ["", "## What is said", "", ...said] : []), ""].join("\n");
}

/** Writes the reel's Markdown beside it (decision 004). */
export function exportMarkdown(data: string, id: string, name: string): { file: string; path: string } {
  const { workspace } = workspaceOf(data, id);
  const script = scriptOf(workspace, name);
  const { dir } = reelFolderOf(data, id, name);
  if (!existsSync(join(dir, "transcript.json"))) throw new Refused(404, `${name} has no reel to export yet`);
  const transcript = JSON.parse(readFileSync(join(dir, "transcript.json"), "utf8")) as Transcript;
  const file = fileOf(dir, "md");
  writeDurable(file, markdown(name, posix.join(workspace.config.scripts, script.path), basename(dir), transcript, existsSync(join(dir, "captions.vtt"))));
  return { file, path: slashes(relative(workspace.root, file)) };
}

/** An export's file, to download: `GET /api/export-file?workspace=&name=&format=md|gif`. */
export function exportFileOf(data: string, id: string, name: string, format: string): string {
  if (format !== "md" && format !== "gif") throw new Refused(400, "format is md or gif");
  const file = fileOf(reelFolderOf(data, id, name).dir, format);
  if (!existsSync(file)) throw new Refused(404, `${name} has no ${format} export`);
  return file;
}

/** The reel's folder and its exports, each saying whether the reel changed since it was written. */
export function exportsOf(data: string, id: string, name: string): ExportsView {
  const { known, workspace } = workspaceOf(data, id);
  const { dir } = reelFolderOf(data, id, name);
  const made = existsSync(join(dir, "manifest.json")) ? statSync(join(dir, "manifest.json")).mtimeMs : 0;
  const files = (["md", "gif"] as const).filter((format) => existsSync(fileOf(dir, format))).map((format) => {
    const { mtimeMs: at, size: bytes } = statSync(fileOf(dir, format));
    return { format, path: slashes(relative(workspace.root, fileOf(dir, format))), at: new Date(at).toISOString(), bytes, ...(at < made ? { older: true as const } : {}) };
  });
  const making = trackedRuns(data, id).find((run) => run.script === name && run.state.kind === "gif" && !isEnded(run.state));
  return { folder: dir, files, ...(making ? { making: `${localSlug(known)}/${making.number}` } : {}) };
}
