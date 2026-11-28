import { resolve } from "node:path";
import { dataDir, rememberWorkspace } from "../host/data.ts";
import { exportMarkdown } from "../studio/exports.ts";
import { findScript } from "../workspace/workspace.ts";
import { type Command, EXIT, parse, UsageError } from "./command.ts";

export const exportReel: Command = {
  summary: "write a file made from a script's reel beside it: Markdown for the docs",
  usage: "flow-reel export <script> --md [--json]",
  run(args) {
    const { positionals: [path], flags } = parse(args, { md: "switch", json: "switch" }, { min: 1, max: 1 });
    if (!flags.md) throw new UsageError("say what to export: --md");
    const { workspace, script } = findScript(resolve(path!));
    const known = rememberWorkspace(dataDir(), workspace);
    const { path: written } = exportMarkdown(dataDir(), known.id, script.name);
    process.stdout.write(flags.json ? `${JSON.stringify({ format: "md", path: written })}\n` : `wrote ${written}\n`);
    return EXIT.ok;
  },
};
