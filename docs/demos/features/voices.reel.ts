// Docs demo: voices. No voice, a cloud voice in flow-reel.json, the key saved unseen, and a speaker per compose.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("The voice is the speech model that speaks your comments. You pick one per workspace.");
  await card.intro({ kicker: "flow-reel", title: "Voices", subtitle: "Who speaks your comments" });

  await card.chapter({ title: "How it works" });
  comment("With no voice set, a reel is silent, with captions. Each one stays long enough to read.");
  await card.code({ label: "flow-reel.json", language: "json", title: "No voice yet", code: '{\n  "scripts": "reels",\n  "output": "reels/out"\n}' });

  comment("Name a cloud voice: OpenAI, Gemini, OpenRouter, ElevenLabs and more. Pick a model, and a speaker.");
  await card.code({ label: "flow-reel.json", language: "json", highlight: "4-8", title: "A cloud voice", code: [
    "{",
    '  "scripts": "reels",',
    '  "output": "reels/out",',
    '  "voice": {',
    '    "adapter": "openrouter",',
    '    "model": "x-ai/grok-voice-tts-1.0",',
    '    "speaker": "rex"',
    "  }",
    "}",
  ].join("\n") });

  comment("The key never goes in the file. key set asks for it without showing it, and keeps it in your system's keychain.");
  await card.terminal({ label: "zsh", title: "Save the key once", lines: [
    { command: "npx flow-reel key set OPENROUTER_API_KEY --global" },
    { output: "key (not shown):\nOPENROUTER_API_KEY (global) is saved in the system keychain, for https://openrouter.ai only" },
    { command: "npx flow-reel compose reels/deploy.reel.ts --speaker eve" },
  ] });

  await card.chapter({ title: "In action" });
  await page.getByRole("region", { name: "Requests per day" }).comment("You're hearing one right now: Grok's voice, rex, through OpenRouter.").hover();
  await page.getByRole("link", { name: "Deploys" }).comment("Only new or changed comments are sent again. The rest come from the cache.").click();

  comment("Pick a voice once, and every reel in the workspace speaks with it.");
  await card.outro({ title: "Voices", url: "docs.codeonym.work/projects/flow-reel", links: ["Voices", "Configuration", "key"] });
});
