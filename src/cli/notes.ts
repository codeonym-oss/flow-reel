import { resolve } from "node:path";
import { dataDir, rememberWorkspace } from "../host/data.ts";
import { notesOf } from "../studio/notes.ts";
import { findScript } from "../workspace/workspace.ts";
import { type Command, EXIT, parse } from "./command.ts";

export const notes: Command = {
  summary: "print a reel's open notes as a request for an agent",
  usage: "flow-reel notes <script> [--json]",
  run(args) {
    const { positionals: [path], flags } = parse(args, { json: "switch" }, { min: 1, max: 1 });
    const { workspace, script } = findScript(resolve(path!));
    const known = rememberWorkspace(dataDir(), workspace);
    const { notes: all, request } = notesOf(dataDir(), known.id, script.name);
    const open = all.filter(({ resolved }) => !resolved);
    if (flags.json) for (const note of open) process.stdout.write(`${JSON.stringify(note)}\n`);
    else process.stdout.write(request ?? `${script.path} has no open notes.\n`);
    return EXIT.ok;
  },
};
