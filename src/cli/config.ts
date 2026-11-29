// `flow-reel config list|get|set|unset`: the global configuration and a workspace's own (GH-111 decisions 001 and 002),
// as npm does with --global and --local. Inside a workspace --local is the default; outside one, --global is needed.
import { dataDir } from "../host/data.ts";
import { KNOWN } from "../settings.ts";
import { CONFIG_FILE, type Config, writeConfig } from "../workspace/config.ts";
import { GLOBAL_FILE, GLOBAL_KEYS, type GlobalConfig, readGlobal, writeGlobal } from "../workspace/global.ts";
import { DEFAULT_KEEP_RUNS, DEFAULT_LIMITS } from "../workspace/limits.ts";
import { type Workspace, findWorkspace } from "../workspace/workspace.ts";
import { type Command, EXIT, UsageError, parse } from "./command.ts";

/** What a workspace's own file lets these commands set; its identity and folders belong to `init`. */
const LOCAL_KEYS = ["integration", "voice", "brand", "limits", "keepRuns", "checks"] as const;

type Level = "local" | "global" | "default";
type Values = Record<string, unknown>;
interface Row { key: string; value: unknown; level: Level }

const isObject = (value: unknown): value is Values => typeof value === "object" && value !== null && !Array.isArray(value);

/** Every value under `prefix`, one row per leaf, with dotted keys. */
function leaves(value: unknown, prefix: string): [string, unknown][] {
  if (!isObject(value)) return [[prefix, value]];
  return Object.entries(value).flatMap(([key, inner]) => leaves(inner, prefix ? `${prefix}.${key}` : key));
}

/** What applies in a workspace, and from which level: a voice entry whole from the nearest level that has one. */
export function effective(local: Partial<Config> | undefined, global: GlobalConfig): Row[] {
  const nearest = (key: "integration" | "keepRuns", fallback: unknown): Row => local?.[key] !== undefined
    ? { key, value: local[key], level: "local" } : global[key] !== undefined
      ? { key, value: global[key], level: "global" } : { key, value: fallback, level: "default" };
  const voice: Row[] = local?.voice ? leaves(local.voice, "voice").map(([key, value]) => ({ key, value, level: "local" }))
    : global.voice ? leaves(global.voice, "voice").map(([key, value]) => ({ key, value, level: "global" }))
      : [{ key: "voice", value: "none: a silent reel, with captions", level: "default" }];
  const limits = Object.entries(DEFAULT_LIMITS).map(([phase, minutes]): Row => {
    const key = `limits.${phase}`, at = phase as keyof typeof DEFAULT_LIMITS;
    return local?.limits?.[at] !== undefined ? { key, value: local.limits[at], level: "local" }
      : global.limits?.[at] !== undefined ? { key, value: global.limits[at], level: "global" } : { key, value: minutes, level: "default" };
  });
  const own = (key: "brand" | "checks"): Row[] => local?.[key] ? leaves(local[key], key).map(([k, value]) => ({ key: k, value, level: "local" })) : [];
  return [nearest("integration", KNOWN.defaults.integration), ...voice, ...limits, nearest("keepRuns", DEFAULT_KEEP_RUNS), ...own("brand"), ...own("checks")];
}

function get(values: Values, path: string[]): unknown {
  return path.reduce<unknown>((at, key) => (isObject(at) ? at[key] : undefined), values);
}

function set(values: Values, path: string[], value: unknown): Values {
  const [key, ...rest] = path;
  if (!rest.length) return { ...values, [key]: value };
  return { ...values, [key]: set(isObject(values[key]) ? values[key] : {}, rest, value) };
}

function unset(values: Values, path: string[]): Values {
  const [key, ...rest] = path;
  if (!(key in values)) return values;
  const { [key]: inner, ...others } = values;
  if (!rest.length) return others;
  const kept = isObject(inner) ? unset(inner, rest) : inner;
  return isObject(kept) && !Object.keys(kept).length ? others : { ...others, [key]: kept };
}

/** A value as typed: JSON when it reads as JSON (numbers, objects, true), else the text itself. */
function valueOf(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}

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
    const global = readGlobal(data);

    if (action === "list") {
      const rows: Row[] = flags.global ? leaves(withoutVersion(global), "").map(([k, v]) => ({ key: k, value: v, level: "global" }))
        : flags.local ? leaves(own(workspace!.config), "").map(([k, v]) => ({ key: k, value: v, level: "local" }))
          : effective(workspace?.config, global);
      if (flags.json) console.log(JSON.stringify(rows, null, 2));
      else for (const row of rows) console.log(`${row.key} = ${show(row.value)}  (${row.level})`);
      return EXIT.ok;
    }

    const level = workspace ? "local" : "global";
    const path = key!.split(".");
    const allowed: readonly string[] = level === "local" ? LOCAL_KEYS : GLOBAL_KEYS;
    if (!allowed.includes(path[0]) || path.some((part) => !part)) {
      throw new Error(`${key} isn't a setting ${level === "local" ? `of ${CONFIG_FILE}` : "of the global configuration"}; it takes ${allowed.join(", ")}`);
    }
    const values: Values = level === "local" ? own(workspace!.config) : withoutVersion(global);

    if (action === "get") {
      const found = get(values, path);
      if (found === undefined) {
        console.error(`${key} isn't set in the ${level} configuration`);
        return EXIT.failed;
      }
      console.log(show(found));
      return EXIT.ok;
    }

    const changed = action === "set" ? set(values, path, valueOf(value!)) : unset(values, path);
    if (level === "local") writeConfig(workspace!.root, { ...workspace!.config, ...blank(workspace!.config), ...changed } as Config);
    else writeGlobal(data, { version: global.version, ...changed });
    console.error(`${action === "set" ? "set" : "unset"} ${key} in ${level === "local" ? `${workspace!.root}/${CONFIG_FILE}` : `${data}/${GLOBAL_FILE}`}`);
    return EXIT.ok;
  },
};

const withoutVersion = ({ version: _, ...values }: GlobalConfig): Values => values;
/** A workspace's settings, without what only `init` writes. */
const own = (config: Config): Values => Object.fromEntries(LOCAL_KEYS.flatMap((key) => (config[key] === undefined ? [] : [[key, config[key]]])));
/** The settings taken out, so an unset one is gone from the file. */
const blank = (config: Config): Partial<Config> => Object.fromEntries(LOCAL_KEYS.map((key) => [key, undefined])) as Partial<Config>;
