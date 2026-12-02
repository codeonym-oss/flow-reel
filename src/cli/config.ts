// `flow-reel config list|get|set|unset`: the global configuration and a workspace's own (GH-111 decisions 001 and 002),
// as npm does with --global and --local. Inside a workspace --local is the default; outside one, --global is needed.
import { dataDir } from "../host/data.ts";
import { changeConfig, configRows, getConfig, valueOf } from "../workspace/configure.ts";
import { type Workspace, findWorkspace } from "../workspace/workspace.ts";
import { type Command, EXIT, UsageError, parse } from "./command.ts";

const show = (value: unknown) => (typeof value === "string" ? value : JSON.stringify(value));

export const config: Command = {
  summary: "show or change the global configuration, or this workspace's",
  usage: "flow-reel config list [--global|--local] [--json]\n" +
    "       flow-reel config get <key> [--global|--local]\n" +
    "       flow-reel config set <key> <value> [--global|--local]\n" +
    "       flow-reel config unset <key> [--global|--local]",
  run(args) {
    const { positionals: [action, key, value, ...extra], flags } = parse(args, { global: "switch", local: "switch", json: "switch" }, { min: 1, max: 3 });
    if (flags.global && flags.local) throw new UsageError("--global and --local can't be given together");
    const needs = { list: 0, get: 1, set: 2, unset: 1 }[action as "list"];
    if (needs === undefined) throw new UsageError(`unknown action ${JSON.stringify(action)}: list, get, set or unset`);
    if ([key, value, ...extra].filter((given) => given !== undefined).length !== needs) throw new UsageError(`config ${action} takes ${needs ? `${needs === 2 ? "a key and a value" : "a key"}` : "no argument"}`);
    const data = dataDir();
    let workspace: Workspace | undefined;
    if (!flags.global) {
      try { workspace = findWorkspace(process.cwd()); }
      catch (error) {
        if (flags.local || action !== "list") throw new Error(`${(error as Error).message}; or give --global`);
      }
    }
    if (action === "list") {
      const rows = configRows(data, workspace, flags.global ? "global" : flags.local ? "local" : undefined);
      if (flags.json) console.log(JSON.stringify(rows, null, 2));
      else for (const row of rows) console.log(`${row.key} = ${show(row.value)}  (${row.level})`);
      return EXIT.ok;
    }
    const level = workspace ? "local" : "global";
    if (action === "get") {
      const found = getConfig(data, workspace, key!);
      if (found === undefined) {
        console.error(`${key} isn't set in the ${level} configuration`);
        return EXIT.failed;
      }
      console.log(show(found));
      return EXIT.ok;
    }
    const file = changeConfig(data, workspace, key!, action === "set" ? valueOf(value!) : undefined);
    console.error(`${action === "set" ? "set" : "unset"} ${key} in ${file}`);
    return EXIT.ok;
  },
};

