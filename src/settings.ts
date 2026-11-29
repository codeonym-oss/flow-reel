// The composer's settings (GH-33 decisions 001, 003 and 004; cloud voices, GH-49): which integration and voice compose a
// script, from flags over `flow-reel.json` over the defaults. Runs on the host as well as in the composer, so it imports
// no adapter.
import type { Transcript } from "./composer/schema/transcript.ts";
import { CONFIG_FILE, type ConfiguredSettings } from "./workspace/config.ts";

export interface VoiceSettings {
  adapter: string; speaker: string; language: string;
  /** A cloud voice's model, its API key's environment variable and its endpoint (GH-49 decisions 001 and 003). */
  model?: string; apiKeyEnv?: string; baseUrl?: string;
}
/** Without a voice, a compose is silent, with captions (GH-112 decision 003). */
export interface Settings { integration: string; voice?: VoiceSettings }
/** What flags can set; each overrides the file. */
export interface SettingsFlags {
  integration?: string; voice?: string; speaker?: string; language?: string; model?: string; apiKeyEnv?: string;
  baseUrl?: string;
}

/**
 * What one voice can be set to. A local voice lists its speakers and languages and needs no key; a cloud voice passes
 * any speaker and language on to its provider, whose lists change, and reads its key from an environment variable.
 */
export interface KnownVoice {
  speaker: string; language: string;
  speakers?: string[]; languages?: string[];
  credentials: string[];
  cloud?: {
    /** The default model; none means the file or a flag must name one. */
    model?: string;
    /** The default environment variable holding the API key; none means the server may need no key. */
    apiKeyEnv?: string;
    /** The default endpoint root; none means the file or a flag must give `baseUrl`. */
    baseUrl?: string;
  };
}

/** What one adapter can be set to, and the environment variables it needs, by name. */
export interface Known {
  integrations: Record<string, { credentials: string[] }>;
  voices: Record<string, KnownVoice>;
  defaults: { integration: string };
}

// The cloud voices (GH-49 decision 002). "auto" lets the provider detect the language from the text.
const cloud = (speaker: string, defaults: NonNullable<KnownVoice["cloud"]>): KnownVoice =>
  ({ speaker, language: "auto", credentials: [], cloud: defaults });

// The shipped model's own lists (Qwen3-TTS 0.6B CustomVoice, revision 85e237c).
export const KNOWN: Known = {
  integrations: { playwright: { credentials: [] } },
  voices: {
    "qwen3-tts-0.6b": {
      speakers: ["Aiden", "Dylan", "Eric", "Ono_Anna", "Ryan", "Serena", "Sohee", "Uncle_Fu", "Vivian"],
      languages: ["chinese", "english", "french", "german", "italian", "japanese", "korean", "portuguese", "russian",
        "spanish"],
      speaker: "Ryan", language: "english", credentials: [],
    },
    openai: cloud("coral", { model: "gpt-4o-mini-tts", apiKeyEnv: "OPENAI_API_KEY", baseUrl: "https://api.openai.com/v1" }),
    gemini: cloud("Kore", { model: "gemini-3.8-flash-tts", apiKeyEnv: "GEMINI_API_KEY",
      baseUrl: "https://generativelanguage.googleapis.com/v1beta" }),
    openrouter: cloud("Kore", { model: "google/gemini-3.8-flash-tts", apiKeyEnv: "OPENROUTER_API_KEY",
      baseUrl: "https://openrouter.ai/api/v1" }),
    together: cloud("tara", { model: "canopylabs/orpheus-3b-0.1-ft", apiKeyEnv: "TOGETHER_API_KEY",
      baseUrl: "https://api.together.ai/v1" }),
    groq: cloud("troy", { model: "canopylabs/orpheus-v1-english", apiKeyEnv: "GROQ_API_KEY",
      baseUrl: "https://api.groq.com/openai/v1" }),
    elevenlabs: cloud("JBFqnCBsd6RMkjVDRZzb", { model: "eleven_multilingual_v2", apiKeyEnv: "ELEVENLABS_API_KEY",
      baseUrl: "https://api.elevenlabs.io/v1" }),
    "openai-compatible": cloud("alloy", {}),
  },
  defaults: { integration: "playwright" },
};

const choose = (what: string, value: string, known: readonly string[] | undefined) => {
  if (known && !known.includes(value)) throw new Error(`unknown ${what} ${JSON.stringify(value)}; known ${what}s: ${known.join(", ")}`);
  return value;
};

/**
 * Flag over file over default, checked against what is known. A voice chosen by flag that differs from the file's
 * leaves the file's speaker and language out, since they belong to the other voice.
 */
export function resolveSettings(file: ConfiguredSettings | undefined, flags: SettingsFlags = {}, known: Known = KNOWN): Settings {
  const integration = choose("integration", flags.integration ?? file?.integration ?? known.defaults.integration,
    Object.keys(known.integrations));
  const fileVoice = file?.voice ?? {};
  const named = flags.voice ?? fileVoice.adapter;
  if (named === undefined) {
    const keys = ["speaker", "language", "model", "apiKeyEnv", "baseUrl"] as const;
    const flag = keys.find((key) => flags[key] !== undefined);
    const field = keys.find((key) => fileVoice[key] !== undefined);
    const given = flag ? `--${flag.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}` : field ? `voice.${field}` : undefined;
    if (given) throw new Error(`${given} needs a voice: set voice.adapter in ${CONFIG_FILE}, or --voice`);
    return { integration };
  }
  const adapter = choose("voice", named, Object.keys(known.voices));
  const fromFile = fileVoice.adapter === adapter ? fileVoice : {};
  const voice = known.voices[adapter];
  const chosen: VoiceSettings = {
    adapter,
    speaker: choose("speaker", flags.speaker ?? fromFile.speaker ?? voice.speaker, voice.speakers),
    language: choose("language", flags.language ?? fromFile.language ?? voice.language, voice.languages),
  };
  for (const [key, flag] of [["model", "--model"], ["apiKeyEnv", "--api-key-env"], ["baseUrl", "--base-url"]] as const) {
    const value = flags[key] ?? fromFile[key] ?? voice.cloud?.[key];
    if (value === undefined) continue;
    if (!voice.cloud) throw new Error(`voice ${adapter} runs locally and takes no ${key} (${flag})`);
    chosen[key] = value;
  }
  if (voice.cloud) {
    if (!chosen.model) throw new Error(`voice ${adapter} needs a model: set voice.model in ${CONFIG_FILE} or --model`);
    if (!chosen.baseUrl) throw new Error(`voice ${adapter} needs a server: set voice.baseUrl in ${CONFIG_FILE} or --base-url`);
    if (!/^https?:\/\//.test(chosen.baseUrl)) throw new Error(`voice.baseUrl must start with http:// or https://`);
    if (chosen.apiKeyEnv !== undefined && !/^[A-Za-z_][A-Za-z0-9_]*$/.test(chosen.apiKeyEnv)) {
      throw new Error(`voice.apiKeyEnv must name an environment variable, such as OPENAI_API_KEY, not hold the key`);
    }
  }
  return { integration, voice: chosen };
}

/** The environment variables the chosen adapters need; throws naming the first one that isn't set. */
export function credentialsFor(settings: Settings, env: NodeJS.ProcessEnv, known: Known = KNOWN): string[] {
  const needs = [
    ...known.integrations[settings.integration].credentials.map((name) => [`integration ${settings.integration}`, name]),
    ...(settings.voice ? [...known.voices[settings.voice.adapter].credentials, ...(settings.voice.apiKeyEnv ? [settings.voice.apiKeyEnv] : [])]
      .map((name) => [`voice ${settings.voice!.adapter}`, name]) : []),
  ];
  const missing = needs.find(([, name]) => !env[name]);
  if (missing) throw new Error(`${missing[0]} needs ${missing[1]}: set it in the environment and compose again`);
  return needs.map(([, name]) => name);
}

/**
 * How the transcript names a voice. A cloud voice adds its model, so changing the model voices the comments again; the
 * local voice keeps the name it had in its image, so clips of reels composed then are reused (GH-197 decision 002).
 */
export const voiceName = ({ adapter, model, speaker, language }: VoiceSettings, known: Known = KNOWN): NonNullable<Transcript["voice"]> =>
  ({ adapter: known.voices[adapter].cloud ? `${adapter}:${model}` : adapter, voice: speaker, seed: 0, language });
