import { dataDir } from "../host/data.ts";
import { startCompose } from "../host/new-run.ts";
import { type Command, parse } from "./command.ts";
import { announce, watchToEnd } from "./watch.ts";
import { unattended } from "./unattended.ts";

export const check: Command = {
  summary: "check a script's steps in the app, with no voice or video",
  usage: "flow-reel check <script.reel.ts> [--integration <name>] [--unattended] [--detach] [--json]",
  async run(args) {
    const { positionals: [path], flags } = parse(args, { integration: "text", detach: "switch", unattended: "switch", json: "switch" }, { min: 1, max: 1 });
    const say = (message: string) => console.error(`flow-reel: ${message}`);
    const { id, run } = await startCompose(dataDir(), { path, say, from: "terminal", unattended: unattended(flags.unattended), kind: "check", flags: { integration: flags.integration } });
    if (flags.detach) return announce(id, run, flags.json);
    return (await watchToEnd(id, run, { json: flags.json, interrupt: "cancels" })).code;
  },
};
