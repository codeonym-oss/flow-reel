// The Settings screen's answers (GH-209): the configuration with each value's level, the saved keys, and a voice tried
// on one line. A key's value comes in once, to be saved, and never goes out: no answer and no message holds one.
import type { SpokenAudio } from "../composer/schema/spoken.ts";
import { detectEngine } from "../host/engine.ts";
import { type KeyOptions, type Scope, knownServer, listKeys, removeKey, saveKey, serverOf, voiceKey } from "../host/keys.ts";
import { type ClientOptions, voiceClient } from "../host/voice-client.ts";
import { voiceServerStatus } from "../host/voice-server.ts";
import { KNOWN, resolveSettings, voiceName } from "../settings.ts";
import { changeConfig, configRows, settable, themes, valueOf } from "../workspace/configure.ts";
import { layered, readGlobal } from "../workspace/global.ts";
import type { ChangeSetting, ChangedSetting, KeyView, RemoveKey, SaveKey, SettingsView, TriedVoice } from "./api.ts";
import { workspaceOf } from "./scripts.ts";
import { Refused } from "./workspaces.ts";

/** What a tried voice says. */
export const TRY_LINE = "This is how the comments of your reels will sound.";

const scopeOf = (value: unknown): Scope => {
  if (value !== "global" && value !== "local") throw new Refused(400, "a key's scope is global or local");
  return value;
};

/** Runs a change, telling a mistake the person can fix from a fault. */
function asked<T>(change: () => T): T {
  try { return change(); }
  catch (error) { throw error instanceof Refused ? error : new Refused(400, (error as Error).message); }
}

/** The configuration as it applies in a workspace, or the global one; the global keys and the workspace's own. */
export function settingsView(data: string, id?: string): SettingsView {
  const found = id ? workspaceOf(data, id).workspace : undefined;
  const workspace = found && { id: found.config.workspace.id, slug: found.config.workspace.slug, title: found.config.workspace.title, root: found.root };
  return {
    ...(workspace ? { workspace } : {}),
    rows: configRows(data, found, found ? undefined : "global"),
    keys: listKeys(data).filter((key) => key.scope === "global" || key.workspace === id) as KeyView[],
    voices: Object.entries(KNOWN.voices).map(([name, { cloud, speaker, language, speakers, languages }]) => ({ name, cloud: !!cloud,
      ...(cloud?.key ? { key: cloud.key } : {}), speaker, language, ...(speakers ? { speakers } : {}), ...(languages ? { languages } : {}),
      ...(cloud?.model ? { model: cloud.model } : {}), ...(cloud?.baseUrl ? { baseUrl: cloud.baseUrl } : {}) })),
    settable: settable(),
    themes: themes(),
  };
}

/** Sets or unsets one key, as `flow-reel config set|unset` does. */
export function changeSetting(data: string, { level, workspace, key, value }: ChangeSetting): ChangedSetting {
  if (level !== "global" && level !== "local") throw new Refused(400, "a setting's level is global or local");
  if (typeof key !== "string" || !key) throw new Refused(400, "key is missing");
  if (value !== undefined && typeof value !== "string") throw new Refused(400, "a value is sent as text, as typed");
  if (level === "local" && !workspace) throw new Refused(400, "a local setting needs its workspace");
  const found = level === "local" ? workspaceOf(data, workspace!).workspace : undefined;
  return { file: asked(() => changeConfig(data, found, key, value === undefined ? undefined : valueOf(value))) };
}

/** Saves a key, as `flow-reel key set` does; the answer names where, never the value. */
export function saveKeyFrom(data: string, { name, scope, workspace, server, value }: SaveKey, options: KeyOptions = {}): KeyView {
  if (typeof name !== "string" || !name) throw new Refused(400, "name is missing");
  if (typeof value !== "string" || !value) throw new Refused(400, "the key is empty");
  const local = scopeOf(scope) === "local";
  if (local) workspaceOf(data, workspace ?? "");
  const to = asked(() => (server ? serverOf(server) : knownServer(name)));
  if (!to) throw new Refused(400, `${name} isn't a known provider's key: name the one server it may reach`);
  return asked(() => saveKey(data, { name, scope, ...(local ? { workspace } : {}), server: to }, value, options)) as KeyView;
}

/** Removes a key, as `flow-reel key remove` does. */
export function removeKeyFrom(data: string, { name, scope, workspace }: RemoveKey, options: KeyOptions = {}): { removed: boolean } {
  const local = scopeOf(scope) === "local";
  return { removed: asked(() => removeKey(data, { name, scope, ...(local ? { workspace } : {}) }, options)) };
}

/** A 16-bit mono PCM answer, as WAV, which a browser can play. */
function wav({ bytes, pcmRate }: SpokenAudio): Buffer {
  if (!pcmRate) return bytes;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + bytes.length, 4); header.write("WAVEfmt ", 8);
  header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(1, 22);
  header.writeUInt32LE(pcmRate, 24); header.writeUInt32LE(pcmRate * 2, 28); header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(bytes.length, 40);
  return Buffer.concat([header, bytes]);
}

export interface TryOptions extends KeyOptions {
  fetch?: ClientOptions["fetch"];
  /** The local voice's server, when it is ready: its endpoint root. */
  localServer?: () => Promise<string | undefined>;
}

const runningServer = async () => {
  const status = await voiceServerStatus(detectEngine());
  return status.running && status.ready ? status.url : undefined;
};

/**
 * Speaks one line with the workspace's voice, as a run would, with its saved key. The local voice is tried only when its
 * server is already up: the studio never starts it for a test.
 */
export async function tryVoice(data: string, id: string, { fetch, localServer = runningServer, ...keys }: TryOptions = {}): Promise<TriedVoice> {
  const { workspace } = workspaceOf(data, id);
  const voice = asked(() => resolveSettings(layered(workspace.config, readGlobal(data))).voice);
  if (!voice) throw new Refused(409, `${workspace.config.workspace.title} has no voice: its reels are silent, with captions`);
  const key = asked(() => voiceKey(data, voice, id, keys));
  let settings = voice;
  let options: ClientOptions = {};
  if (!KNOWN.voices[voice.adapter].cloud) {
    const url = await localServer();
    if (!url) throw new Refused(409, `the local voice's server isn't running: \`flow-reel voice start\` starts it`);
    settings = { ...voice, model: voice.adapter, baseUrl: url };
    options = { concurrency: 1, timeoutMs: 900_000 };
  }
  let audio: SpokenAudio | undefined;
  try {
    await voiceClient(settings, { ...options, attempts: 1, ...(key ? { key } : {}), ...(fetch ? { fetch } : {}) })
      .speak([{ index: 0, text: TRY_LINE }], (_, answer) => { audio = answer; });
  } catch (error) { throw new Refused(502, (error as Error).message); }
  return { voice: voiceName(voice), text: TRY_LINE, audio: wav(audio!).toString("base64") };
}
