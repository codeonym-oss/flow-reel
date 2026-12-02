// What the studio's Settings screen reads and changes (GH-209), against a data folder made here and a keychain kept in
// memory, so no test touches the keychain of whoever runs it.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { rememberWorkspace } from "../../src/host/data.ts";
import type { Keychain } from "../../src/host/keys.ts";
import { TRY_LINE, changeSetting, removeKeyFrom, saveKeyFrom, settingsView, tryVoice } from "../../src/studio/settings.ts";
import { findWorkspace } from "../../src/workspace/workspace.ts";
import { CONFIG, folder, project } from "./runs.ts";

const memory = (): Keychain => {
  const entries = new Map<string, string>();
  return { set: (account, value) => { entries.set(account, value); }, get: (account) => entries.get(account) ?? null, remove: (account) => { entries.delete(account); } };
};

function setUp(voice?: object) {
  const [data, root] = [folder(), project()];
  if (voice) writeFileSync(join(root, "flow-reel.json"), JSON.stringify({ ...CONFIG, voice }));
  rememberWorkspace(data, findWorkspace(root));
  return { data, root, id: CONFIG.workspace.id };
}

describe("the Settings screen's data", () => {
  it("shows what applies in a workspace and from where, or the global configuration alone", () => {
    const { data, id } = setUp({ adapter: "openai", speaker: "nova" });
    writeFileSync(join(data, "config.json"), JSON.stringify({ version: 1, keepRuns: 3 }));
    const rows = settingsView(data, id).rows;
    expect(rows).toContainEqual({ key: "voice.adapter", value: "openai", level: "local" });
    expect(rows).toContainEqual({ key: "keepRuns", value: 3, level: "global" });
    expect(rows).toContainEqual({ key: "limits.render", value: expect.any(Number), level: "default" });
    expect(settingsView(data).rows).toEqual([{ key: "keepRuns", value: 3, level: "global" }]);
    expect(settingsView(data).voices).toContainEqual(expect.objectContaining({ name: "openai", cloud: true, key: "OPENAI_API_KEY", speaker: "coral" }));
  });

  it("gives each setting with a control its choices and default, and says which the global configuration takes", () => {
    const { data } = setUp();
    const { settable, themes, voices } = settingsView(data);
    expect(settable["brand.theme"]).toEqual({ choices: ["ink", "paper", "ocean", "ember"], default: "ink", global: false });
    expect(settable["checks.every"]).toMatchObject({ default: "never", global: false });
    expect(settable["limits.render"]).toEqual({ default: 120, global: true });
    expect(themes.map(({ name }) => name)).toEqual(["ink", "paper", "ocean", "ember"]);
    expect(voices.find(({ name }) => name === "qwen3-tts-0.6b")).toMatchObject({ cloud: false, speaker: "Ryan", speakers: expect.arrayContaining(["Ryan"]) });
  });

  it("sets and unsets a value at the level asked, as typed, and refuses one that makes the file invalid", () => {
    const { data, root, id } = setUp();
    expect(changeSetting(data, { level: "local", workspace: id, key: "voice", value: '{"adapter":"openai"}' }).file).toBe(join(root, "flow-reel.json"));
    expect(changeSetting(data, { level: "global", key: "keepRuns", value: "4" }).file).toBe(join(data, "config.json"));
    expect(JSON.parse(readFileSync(join(root, "flow-reel.json"), "utf8")).voice).toEqual({ adapter: "openai" });
    expect(JSON.parse(readFileSync(join(data, "config.json"), "utf8")).keepRuns).toBe(4);
    changeSetting(data, { level: "local", workspace: id, key: "voice" });
    expect(JSON.parse(readFileSync(join(root, "flow-reel.json"), "utf8")).voice).toBeUndefined();
    expect(() => changeSetting(data, { level: "local", workspace: id, key: "workspace.title", value: "x" })).toThrow(/isn't a setting/);
    expect(() => changeSetting(data, { level: "global", key: "keepRuns", value: "lots" })).toThrow();
  });

  it("saves a key for its server, lists it without its value, and removes it", () => {
    const { data, id } = setUp();
    const keychain = memory();
    const saved = saveKeyFrom(data, { name: "OPENAI_API_KEY", scope: "global", value: "sk-settings-secret" }, { keychain });
    expect(saved).toEqual({ name: "OPENAI_API_KEY", scope: "global", server: "https://api.openai.com", store: "keychain" });
    saveKeyFrom(data, { name: "MY_KEY", scope: "local", workspace: id, server: "http://localhost:8880/v1", value: "sk-local" }, { keychain });
    const view = settingsView(data, id);
    expect(view.keys.map(({ name, scope }) => `${name} ${scope}`)).toEqual(["OPENAI_API_KEY global", "MY_KEY local"]);
    expect(JSON.stringify(view)).not.toContain("sk-");
    expect(settingsView(data).keys.map(({ name }) => name)).toEqual(["OPENAI_API_KEY"]);
    expect(() => saveKeyFrom(data, { name: "MY_OTHER", scope: "global", value: "v" }, { keychain })).toThrow(/known provider/);
    expect(() => saveKeyFrom(data, { name: "MY_KEY", scope: "local", value: "v" }, { keychain })).toThrow(/no workspace/);
    expect(removeKeyFrom(data, { name: "MY_KEY", scope: "local", workspace: id }, { keychain })).toEqual({ removed: true });
    expect(removeKeyFrom(data, { name: "MY_KEY", scope: "local", workspace: id }, { keychain })).toEqual({ removed: false });
  });

  it("tries the workspace's voice with its saved key, and plays PCM as WAV", async () => {
    const { data, id } = setUp({ adapter: "openai", baseUrl: "http://127.0.0.1:8880/v1",
      key: { name: "MY_KEY", scope: "global" } });
    const keychain = memory();
    const asked: { url: string; auth?: string; text?: string }[] = [];
    const fetch = (async (url: string, init: RequestInit) => {
      asked.push({ url, auth: (init.headers as Record<string, string>).authorization, text: JSON.parse(init.body as string).input });
      return new Response(new Uint8Array([1, 0, 2, 0]), { headers: { "content-type": "audio/pcm;rate=24000" } });
    }) as typeof globalThis.fetch;
    await expect(tryVoice(data, id, { fetch, keychain })).rejects.toThrow(/needs the global key MY_KEY/);
    saveKeyFrom(data, { name: "MY_KEY", scope: "global", server: "http://127.0.0.1:8880", value: "sk-try" }, { keychain });
    const tried = await tryVoice(data, id, { fetch, keychain });
    expect(asked).toEqual([{ url: "http://127.0.0.1:8880/v1/audio/speech", auth: "Bearer sk-try", text: TRY_LINE }]);
    expect(tried.text).toBe(TRY_LINE);
    expect(JSON.stringify(tried)).not.toContain("sk-try");
    const audio = Buffer.from(tried.audio, "base64");
    expect(audio.subarray(0, 4).toString()).toBe("RIFF");
    expect(audio.readUInt32LE(24)).toBe(24000);
    expect(audio.subarray(44)).toEqual(Buffer.from([1, 0, 2, 0]));
  });

  it("doesn't start the local voice's server for a test, and says a silent workspace has no voice", async () => {
    const local = setUp({ adapter: "qwen3-tts-0.6b" });
    await expect(tryVoice(local.data, local.id, { localServer: async () => undefined })).rejects.toThrow(/flow-reel voice start/);
    const silent = setUp();
    await expect(tryVoice(silent.data, silent.id)).rejects.toThrow(/has no voice/);
  });
});
