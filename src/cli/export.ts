import { resolve } from "node:path";
import { dataDir, rememberWorkspace } from "../host/data.ts";
import { startCompose } from "../host/new-run.ts";
import { exportMarkdown } from "../studio/exports.ts";
import { findScript } from "../workspace/workspace.ts";
import { type Command, EXIT, parse, UsageError } from "./command.ts";
import { announce, watchToEnd } from "./watch.ts";

export const exportReel: Command = {
  summary: "write a file made from a script's reel beside it: Markdown for the docs, or a GIF",
  usage: "flow-reel export <script> --md|--gif [--detach] [--json]",
  async run(args) {
    const { positionals: [path], flags } = parse(args, { md: "switch", gif: "switch", detach: "switch", json: "switch" }, { min: 1, max: 1 });
    if (!flags.md === !flags.gif) throw new UsageError("say what to export: --md or --gif");
    if (flags.gif) {
      // A GIF needs ffmpeg, so it is a run in the composer image, taking its turn at heavy work (GH-187 decision 001).
      const say = (message: string) => console.error(`flow-reel: ${message}`);
      const { id, run } = await startCompose(dataDir(), { path: path!, say, from: "terminal", kind: "gif" });
      if (flags.detach) return announce(id, run, flags.json);
      return (await watchToEnd(id, run, { json: flags.json, interrupt: "cancels" })).code;
    }
    const { workspace, script } = findScript(resolve(path!));
    const known = rememberWorkspace(dataDir(), workspace);
    const { path: written } = exportMarkdown(dataDir(), known.id, script.name);
    process.stdout.write(flags.json ? `${JSON.stringify({ format: "md", path: written })}\n` : `wrote ${written}\n`);
    return EXIT.ok;
  },
};
