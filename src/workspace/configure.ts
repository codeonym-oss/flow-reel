// Reading and changing the global configuration and a workspace's own (GH-111 decisions 001 and 002): what
// `flow-reel config` and the studio's Settings screen do.
import { join } from "node:path";
import { THEMES, THEME_NAMES, TRANSITION_NAMES } from "../composer/cards/brand.ts";
import { KNOWN } from "../settings.ts";
import { CHECKS, CONFIG_FILE, type Config, EVERY, writeConfig } from "./config.ts";
import { GLOBAL_FILE, GLOBAL_KEYS, type GlobalConfig, readGlobal, writeGlobal } from "./global.ts";
import { DEFAULT_KEEP_RUNS, DEFAULT_LIMITS } from "./limits.ts";
import type { Workspace } from "./workspace.ts";

/** What a workspace's own file lets these commands set; its identity and folders belong to `init`. */
export const LOCAL_KEYS = ["integration", "voice", "brand", "limits", "keepRuns", "checks"] as const;

export type Level = "local" | "global" | "default";
type Values = Record<string, unknown>;
export interface Row { key: string; value: unknown; level: Level }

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

export interface Settable { choices?: readonly string[]; default?: unknown; global: boolean }

/** The settings a form can offer a control for, by dotted key: the values each takes, its default, and whether the
 * global configuration takes it too. The voice's depend on the voice, in `KNOWN`. Cards are `ink` and `fade` unless set. */
export function settable(): Record<string, Settable> {
  const entries: [string, Omit<Settable, "global">][] = [
    ["integration", { choices: Object.keys(KNOWN.integrations), default: KNOWN.defaults.integration }],
    ...Object.entries(DEFAULT_LIMITS).map(([phase, minutes]): [string, Omit<Settable, "global">] => [`limits.${phase}`, { default: minutes }]),
    ["keepRuns", { default: DEFAULT_KEEP_RUNS }],
    ["brand.theme", { choices: THEME_NAMES, default: "ink" }], ["brand.accent", {}], ["brand.logo", {}],
    ["brand.fonts.heading", {}], ["brand.fonts.body", {}],
    ["brand.enter", { choices: TRANSITION_NAMES, default: "fade" }], ["brand.exit", { choices: TRANSITION_NAMES, default: "fade" }],
    ["checks.every", { choices: EVERY, default: CHECKS.every }], ["checks.at", { default: CHECKS.at }],
  ];
  const global = (key: string) => (GLOBAL_KEYS as readonly string[]).includes(key.split(".")[0]!);
  return Object.fromEntries(entries.map(([key, about]) => [key, { ...about, global: global(key) }]));
}

/** The card themes, with the colours a swatch of each shows. */
export const themes = () => THEME_NAMES.map((name) => ({ name, bg: THEMES[name].bg, fg: THEMES[name].fg, accent: THEMES[name].accent }));

/** The rows `config list` shows: what applies, or only one file's values. */
export function configRows(data: string, workspace: Workspace | undefined, only?: "global" | "local"): Row[] {
  const global = readGlobal(data);
  if (only === "global") return leaves(withoutVersion(global), "").map(([key, value]) => ({ key, value, level: "global" }));
  if (only === "local") return leaves(own(workspace!.config), "").map(([key, value]) => ({ key, value, level: "local" }));
  return effective(workspace?.config, global);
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
export function valueOf(text: string): unknown {
  try { return JSON.parse(text); } catch { return text; }
}

/** One file's values, and the path of a key in it; throws when the file can't hold that key. */
function at(data: string, workspace: Workspace | undefined, key: string): { values: Values; path: string[] } {
  const path = key.split(".");
  const allowed: readonly string[] = workspace ? LOCAL_KEYS : GLOBAL_KEYS;
  if (!allowed.includes(path[0]) || path.some((part) => !part)) {
    throw new Error(`${key} isn't a setting ${workspace ? `of ${CONFIG_FILE}` : "of the global configuration"}; it takes ${allowed.join(", ")}`);
  }
  return { values: workspace ? own(workspace.config) : withoutVersion(readGlobal(data)), path };
}

/** A key's value in the workspace's file, or the global one without a workspace; undefined when it isn't set there. */
export function getConfig(data: string, workspace: Workspace | undefined, key: string): unknown {
  const { values, path } = at(data, workspace, key);
  return get(values, path);
}

/**
 * Sets or unsets a key in the workspace's file, or the global one without a workspace, and says which file changed.
 * A change that would make the file invalid is refused, naming why.
 */
export function changeConfig(data: string, workspace: Workspace | undefined, key: string, value?: unknown): string {
  const { values, path } = at(data, workspace, key);
  const changed = value === undefined ? unset(values, path) : set(values, path, value);
  if (workspace) {
    writeConfig(workspace.root, { ...workspace.config, ...blank(), ...changed } as Config);
    return join(workspace.root, CONFIG_FILE);
  }
  writeGlobal(data, { version: readGlobal(data).version, ...changed });
  return join(data, GLOBAL_FILE);
}

const withoutVersion = ({ version: _, ...values }: GlobalConfig): Values => values;
/** A workspace's settings, without what only `init` writes. */
const own = (config: Config): Values => Object.fromEntries(LOCAL_KEYS.flatMap((key) => (config[key] === undefined ? [] : [[key, config[key]]])));
/** The settings taken out, so an unset one is gone from the file. */
const blank = (): Partial<Config> => Object.fromEntries(LOCAL_KEYS.map((key) => [key, undefined])) as Partial<Config>;
