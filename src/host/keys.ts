// API keys (GH-111 decisions 003 and 005): in the system keychain, or, where none answers, in `credentials.json` in the
// data folder, which only the person can read. `keys.json` beside it lists every key's name, scope, server and store,
// never a value, since a keychain can't be listed. Nothing here prints or logs a value.
import { execFileSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { Entry } from "@napi-rs/keyring";
import { KNOWN, type VoiceSettings } from "../settings.ts";

export type Scope = "global" | "local";

export interface SavedKey {
  name: string;
  scope: Scope;
  /** The workspace a local key belongs to. */
  workspace?: string;
  /** The origin of the one server the key may reach. */
  server: string;
  store: "keychain" | "file";
}

/** The system keychain, as far as flow-reel uses it; throws when there is none. */
export interface Keychain {
  set(account: string, value: string): void;
  get(account: string): string | null;
  remove(account: string): void;
}

export const INDEX_FILE = "keys.json";
export const CREDENTIALS_FILE = "credentials.json";
const NAME = /^[A-Z][A-Z0-9_]*$/;

/**
 * The system's keychain; entries are named after the data folder, so two data folders never share a key. On Linux only
 * the Secret Service counts: the kernel keyring forgets its keys when the computer restarts.
 */
export const systemKeychain = (data: string): Keychain => {
  const entry = (account: string) => new Entry(`flow-reel ${resolve(data)}`, account, { linux: { store: "secret-service" } });
  return {
    set: (account, value) => entry(account).setPassword(value),
    get: (account) => entry(account).getPassword(),
    remove: (account) => { entry(account).deletePassword(); },
  };
};

export interface KeyOptions {
  keychain?: Keychain;
  platform?: NodeJS.Platform;
  /** Told when a key goes to the file, every time (decision 003). */
  say?: (message: string) => void;
}

/** Where a key is told apart from another of the same name: nobody types or sees it. */
const account = ({ name, scope, workspace }: Pick<SavedKey, "name" | "scope" | "workspace">) =>
  scope === "global" ? `global/${name}` : `${workspace}/${name}`;

const same = (a: Pick<SavedKey, "name" | "scope" | "workspace">, b: typeof a) => account(a) === account(b);

export function keyName(name: string): string {
  if (!NAME.test(name)) throw new Error(`${JSON.stringify(name)} isn't a key's name: use capitals, digits and underscores, such as OPENAI_API_KEY`);
  return name;
}

/** The origin of a server's address, which is all a key is tied to. */
export function serverOf(url: string): string {
  let parsed: URL;
  try { parsed = new URL(url); } catch { throw new Error(`${url} isn't a server's address, such as https://api.example.com`); }
  if (!["http:", "https:"].includes(parsed.protocol)) throw new Error(`${url} isn't an http or https address`);
  return parsed.origin;
}

/** The server a known provider's usual key goes to: a key named OPENAI_API_KEY is OpenAI's. */
export function knownServer(name: string): string | undefined {
  const servers = new Set(Object.values(KNOWN.voices).flatMap(({ cloud }) =>
    cloud?.key === name && cloud.baseUrl ? [serverOf(cloud.baseUrl)] : []));
  return servers.size === 1 ? [...servers][0] : undefined;
}

export function listKeys(data: string): SavedKey[] {
  try { return JSON.parse(readFileSync(join(data, INDEX_FILE), "utf8")) as SavedKey[]; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

function writeJson(file: string, value: unknown, secret: boolean, platform: NodeJS.Platform): void {
  const temporary = `${file}.tmp`;
  writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { mode: 0o600 });
  if (secret) protect(temporary, platform);
  renameSync(temporary, file);
}

/** Lets only the person read the file. */
function protect(file: string, platform: NodeJS.Platform): void {
  if (platform !== "win32") return chmodSync(file, 0o600);
  execFileSync("icacls", [file, "/inheritance:r", "/grant:r", `${process.env.USERNAME}:F`], { stdio: "ignore" });
}

/** Throws, saying how to fix it, when someone else can read the credentials file. */
export function checkProtected(file: string, platform: NodeJS.Platform = process.platform): void {
  if (platform !== "win32") {
    const mode = statSync(file).mode & 0o777;
    if (mode & 0o077) throw new Error(`${file} can be read by others (mode ${mode.toString(8)}): run \`chmod 600 ${file}\``);
    return;
  }
  // Each entry reads `DOMAIN\name:(rights)`; the first follows the file's name, and a summary line ends the list.
  const others = execFileSync("icacls", [file], { encoding: "utf8" }).split(/\r?\n/)
    .map((line, i) => (i === 0 ? line.slice(file.length) : line).trim())
    .flatMap((line) => /^(.+?):\(/.exec(line)?.[1] ?? [])
    .filter((who) => !who.endsWith(`\\${process.env.USERNAME}`) && !/(SYSTEM|Administrators)$/i.test(who));
  if (others.length) {
    throw new Error(`${file} can be read by ${others.join(", ")}: run \`icacls "${file}" /inheritance:r /grant:r "%USERNAME%:F"\``);
  }
}

function readCredentials(data: string): Record<string, string> {
  const file = join(data, CREDENTIALS_FILE);
  if (!existsSync(file)) return {};
  checkProtected(file);
  return JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;
}

/** Saves a key with its server; replaces one of the same name and scope. */
export function saveKey(data: string, key: Omit<SavedKey, "store">, value: string, { keychain = systemKeychain(data), platform = process.platform, say = () => {} }: KeyOptions = {}): SavedKey {
  keyName(key.name);
  if (!value.trim()) throw new Error("the key is empty");
  mkdirSync(data, { recursive: true });
  removeKey(data, key, { keychain, platform });
  let store: SavedKey["store"] = "keychain";
  try { keychain.set(account(key), value); }
  catch {
    store = "file";
    const file = join(data, CREDENTIALS_FILE);
    writeJson(file, { ...readCredentials(data), [account(key)]: value }, true, platform);
    say(`no system keychain answered: ${key.name} is saved in ${file}, which only you can read`);
  }
  const saved: SavedKey = { ...key, store };
  writeJson(join(data, INDEX_FILE), [...listKeys(data), saved], false, platform);
  return saved;
}

/** The value of a saved key, with what it was saved with; undefined when there is none. */
export function readKey(data: string, key: Pick<SavedKey, "name" | "scope" | "workspace">, { keychain = systemKeychain(data) }: KeyOptions = {}): { key: SavedKey; value: string } | undefined {
  const saved = listKeys(data).find((other) => same(other, key));
  if (!saved) return undefined;
  const value = saved.store === "keychain" ? keychain.get(account(saved)) : readCredentials(data)[account(saved)];
  if (!value) throw new Error(`${saved.name} is listed but not in the ${saved.store === "keychain" ? "system keychain" : "credentials file"}: save it again with \`flow-reel key set ${saved.name}\``);
  return { key: saved, value };
}

/** Removes a key; says whether there was one. */
export function removeKey(data: string, key: Pick<SavedKey, "name" | "scope" | "workspace">, { keychain = systemKeychain(data), platform = process.platform }: KeyOptions = {}): boolean {
  const keys = listKeys(data);
  const saved = keys.find((other) => same(other, key));
  if (!saved) return false;
  if (saved.store === "keychain") {
    try { keychain.remove(account(saved)); } catch { /* gone from the keychain already */ }
  } else {
    const { [account(saved)]: _, ...others } = readCredentials(data);
    writeJson(join(data, CREDENTIALS_FILE), others, true, platform);
  }
  writeJson(join(data, INDEX_FILE), keys.filter((other) => other !== saved), false, platform);
  return true;
}

/**
 * The value of the key a voice sends, once it is known to be saved for the voice's own server (decisions 004 and 005);
 * undefined for a voice that sends none. Throws, saying what to run, when it isn't saved or is saved for another server.
 */
export function voiceKey(data: string, voice: VoiceSettings, workspace: string, options: KeyOptions = {}): string | undefined {
  if (!voice.key) return undefined;
  const { name, scope } = voice.key;
  const found = readKey(data, { name, scope, workspace }, options);
  if (!found) {
    throw new Error(`voice ${voice.adapter} needs the ${scope} key ${name}: save it with \`flow-reel key set ${name} --${scope}\`` +
      (scope === "local" ? " in the workspace" : ""));
  }
  const server = serverOf(voice.baseUrl!);
  if (server !== found.key.server) {
    throw new Error(`voice ${voice.adapter} would send ${name} to ${server}, but that key is saved for ${found.key.server} only: ` +
      `set voice.baseUrl to it, or save a key for ${server} with \`flow-reel key set <NAME> --server ${server}\``);
  }
  return found.value;
}
