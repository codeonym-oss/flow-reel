import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { containerArgs } from "../../src/host/container.ts";
import { KNOWN, type Settings, resolveSettings } from "../../src/settings.ts";
import { type Config, validateConfig, withSettings, writeConfig } from "../../src/workspace/config.ts";

const dirs: string[] = [];
afterEach(() => dirs.forEach((dir) => rmSync(dir, { recursive: true, force: true })));
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), "flow-reel-settings-"));
  dirs.push(dir);
  return dir;
};

const config: Config = { version: 2, workspace: { id: "abcdefghijkl", slug: "shop", title: "Shop" }, scripts: "reels", output: "reels/out" };
/** The arguments that compose with these settings, which the engine's command line shows. */
const runArgs = (settings: Settings) => containerArgs({ engine: { command: "docker", kind: "docker", desktop: false },
  image: "image", name: "flow-reel", runDir: "/run", out: "/run/out", uid: 1, gid: 1, request: { phase: "voice", voice: settings.voice && KNOWN.voices[settings.voice.adapter] ? settings.voice : LOCAL.voice } });
const DEFAULTS = { integration: "playwright" };
const LOCAL = { integration: "playwright", voice: { adapter: "qwen3-tts-0.6b", speaker: "Ryan", language: "english" } };
it("has no voice when none is set (GH-112 decision 003)", () => {
  expect(resolveSettings(undefined)).toEqual(DEFAULTS);
  expect(resolveSettings({})).toEqual(DEFAULTS);
  expect(() => resolveSettings({ voice: { speaker: "Aiden" } })).toThrow("voice.speaker needs a voice: set voice.adapter in flow-reel.json, or --voice");
  expect(() => resolveSettings(undefined, { baseUrl: "https://x" })).toThrow("--base-url needs a voice");
  expect(() => resolveSettings({ voice: { key: { name: "K", scope: "global" } } })).toThrow("voice.key needs a voice");
});

it("takes the voice's defaults, then the file, then a flag (GH-33 decision 001)", () => {
  expect(resolveSettings({ voice: { adapter: "qwen3-tts-0.6b" } })).toEqual(LOCAL);
  expect(resolveSettings(undefined, { voice: "qwen3-tts-0.6b" })).toEqual(LOCAL);
  const file = { voice: { adapter: "qwen3-tts-0.6b", speaker: "Aiden", language: "french" } };
  expect(resolveSettings(file).voice).toEqual({ adapter: "qwen3-tts-0.6b", speaker: "Aiden", language: "french" });
  expect(resolveSettings(file, { speaker: "Serena" }).voice).toEqual({ adapter: "qwen3-tts-0.6b", speaker: "Serena", language: "french" });
  expect(resolveSettings(undefined, { voice: "qwen3-tts-0.6b", language: "german" }).voice).toEqual({ adapter: "qwen3-tts-0.6b", speaker: "Ryan", language: "german" });
});

it("leaves the file's speaker and language out when a flag picks another voice", () => {
  const file = { voice: { adapter: "qwen3-tts-0.6b", speaker: "Aiden" } };
  expect(resolveSettings(file, { voice: "groq" }).voice).toMatchObject({ adapter: "groq", speaker: "troy", language: "auto" });
});

it("names the known values when one is unknown", () => {
  expect(() => resolveSettings(undefined, { integration: "cypress" })).toThrow('unknown integration "cypress"; known integrations: playwright');
  expect(() => resolveSettings(undefined, { voice: "x" })).toThrow('unknown voice "x"; known voices: qwen3-tts-0.6b');
  expect(() => resolveSettings({ voice: { adapter: "qwen3-tts-0.6b", speaker: "ryan" } })).toThrow(
    'unknown speaker "ryan"; known speakers: Aiden, Dylan, Eric, Ono_Anna, Ryan, Serena, Sohee, Uncle_Fu, Vivian');
  expect(() => resolveSettings(undefined, { voice: "qwen3-tts-0.6b", language: "English" })).toThrow('unknown language "English"; known languages: chinese,');
});

it("saves the settings in the config, and keeps the rest of it", () => {
  const dir = folder();
  writeConfig(dir, withSettings({ ...config, brand: { theme: "ocean" } }, LOCAL));
  expect(JSON.parse(readFileSync(join(dir, "flow-reel.json"), "utf8"))).toEqual({ ...config, brand: { theme: "ocean" }, ...LOCAL });
});

describe("cloud voices (GH-49)", () => {
  it("fills in the provider's model, speaker, usual key, global, and server (GH-111 decision 004)", () => {
    expect(resolveSettings({ voice: { adapter: "openai" } }).voice).toEqual({ adapter: "openai", speaker: "coral",
      language: "auto", model: "gpt-4o-mini-tts", key: { name: "OPENAI_API_KEY", scope: "global" }, baseUrl: "https://api.openai.com/v1" });
    expect(resolveSettings(undefined, { voice: "gemini", model: "gemini-3.8-flash-lite-tts", speaker: "Puck" }).voice)
      .toMatchObject({ adapter: "gemini", model: "gemini-3.8-flash-lite-tts", speaker: "Puck", key: { name: "GEMINI_API_KEY", scope: "global" } });
  });

  it("passes any speaker and language on, since the provider's lists change", () => {
    expect(resolveSettings(undefined, { voice: "elevenlabs", speaker: "a-voice-id", language: "fr" }).voice)
      .toMatchObject({ speaker: "a-voice-id", language: "fr" });
  });

  it("takes the saved key the file names, and refuses a key, a bad key entry or apiKeyEnv in the file", () => {
    const key = { name: "MY_GROQ_KEY", scope: "local" as const };
    expect(resolveSettings({ voice: { adapter: "groq", key } }).voice?.key).toEqual(key);
    expect(resolveSettings({ voice: { adapter: "groq", key } }, { voice: "openai" }).voice?.key).toEqual({ name: "OPENAI_API_KEY", scope: "global" });
    expect(() => resolveSettings({ voice: { adapter: "qwen3-tts-0.6b", key } })).toThrow("voice qwen3-tts-0.6b runs locally and takes no key");
    expect(validateConfig({ ...config, voice: { adapter: "openai", apiKey: "sk-123" } })).toEqual([
      'voice.apiKey: keys don\'t go in a settings file; save it with `flow-reel key set <NAME>` and name it in voice.key, as { "name": "<NAME>", "scope": "global" }']);
    for (const bad of [{ name: "MY_KEY" }, { name: "my-key", scope: "global" }, { name: "K", scope: "global", value: "sk" }, "MY_KEY"]) {
      expect(validateConfig({ ...config, voice: { adapter: "openai", key: bad } } as never)).toEqual([expect.stringContaining("voice.key must be")]);
    }
    expect(validateConfig({ ...config, voice: { adapter: "openai", apiKeyEnv: "OPENAI_API_KEY" } } as never)).toEqual([expect.stringContaining('unknown key "apiKeyEnv"')]);
  });

  it("needs a model and a server for an OpenAI-compatible server, and no key unless named", () => {
    expect(() => resolveSettings(undefined, { voice: "openai-compatible" })).toThrow("voice openai-compatible needs a model");
    expect(() => resolveSettings(undefined, { voice: "openai-compatible", model: "kokoro" }))
      .toThrow("voice openai-compatible needs a server: set voice.baseUrl");
    const settings = resolveSettings(undefined, { voice: "openai-compatible", model: "kokoro", baseUrl: "http://localhost:8880/v1" });
    expect(settings.voice?.key).toBeUndefined();
    expect(() => resolveSettings(undefined, { voice: "openai", baseUrl: "api.openai.com" })).toThrow("must start with http");
  });

  it("refuses cloud settings for the local voice", () => {
    expect(() => resolveSettings(undefined, { voice: "qwen3-tts-0.6b", model: "x" })).toThrow("voice qwen3-tts-0.6b runs locally and takes no model (--model)");
  });

  it("names its key, gives it to no container, and writes no key anywhere", () => {
    const settings = resolveSettings(undefined, { voice: "openai" });
    const args = runArgs(settings);
    expect(args.join(" ")).not.toMatch(/OPENAI_API_KEY=|--env/);
    const dir = folder();
    writeConfig(dir, withSettings(config, settings));
    expect(JSON.parse(readFileSync(join(dir, "flow-reel.json"), "utf8")).voice.key).toEqual({ name: "OPENAI_API_KEY", scope: "global" });
  });
});
