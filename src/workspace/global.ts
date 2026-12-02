// The global configuration (GH-111 decisions 001 and 002): `config.json` in flow-reel's data folder sets the defaults of
// every workspace on this computer. A workspace's `flow-reel.json` overrides it, and a flag overrides both; a voice entry
// is taken whole from the nearest level that has one.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Limits } from "./limits.ts";
import { type Config, type ConfiguredSettings, isObject, unknownKey, validateKeepRuns, validateLimits, validateSettings } from "./config.ts";

export const GLOBAL_FILE = "config.json";
export const GLOBAL_VERSION = 1;

/** What the global configuration can set: what a workspace sets for itself, but no brand, whose files are a workspace's. */
export interface GlobalConfig extends ConfiguredSettings {
  version: typeof GLOBAL_VERSION;
  limits?: Partial<Limits>;
  keepRuns?: number;
}

export const GLOBAL_KEYS = ["integration", "voice", "limits", "keepRuns"] as const;

export function validateGlobal(value: unknown): string[] {
  if (!isObject(value)) return ["must be a JSON object"];
  const extra = unknownKey("", value, ["version", ...GLOBAL_KEYS]);
  return [...(extra ? [extra] : []), ...(value.version === GLOBAL_VERSION ? [] : [`version must be ${GLOBAL_VERSION}`]),
    ...validateSettings(value), ...validateLimits(value.limits), ...validateKeepRuns(value.keepRuns)];
}

/** The data folder's global configuration; an empty one when there is none. Throws naming what is wrong with it. */
export function readGlobal(data: string): GlobalConfig {
  const file = join(data, GLOBAL_FILE);
  let text: string;
  try { text = readFileSync(file, "utf8"); }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return { version: GLOBAL_VERSION };
    throw error;
  }
  let value: unknown;
  try { value = JSON.parse(text); }
  catch (error) { throw new Error(`${file}: ${(error as Error).message}`); }
  const errors = validateGlobal(value);
  if (errors.length) throw new Error(`${file}: ${errors.join("; ")}`);
  return value as GlobalConfig;
}

export function writeGlobal(data: string, config: GlobalConfig): void {
  const errors = validateGlobal(config);
  if (errors.length) throw new Error(`${GLOBAL_FILE}: ${errors.join("; ")}`);
  mkdirSync(data, { recursive: true });
  const file = join(data, GLOBAL_FILE);
  writeFileSync(`${file}.tmp`, `${JSON.stringify(config, null, 2)}\n`);
  renameSync(`${file}.tmp`, file);
}

/** The settings a workspace composes with before flags: its own, else the global ones; a voice entry is whole. */
export const layered = (local: Config, global: GlobalConfig): ConfiguredSettings => ({
  ...(local.integration ?? global.integration ? { integration: local.integration ?? global.integration } : {}),
  ...(local.voice ?? global.voice ? { voice: local.voice ?? global.voice } : {}),
});
