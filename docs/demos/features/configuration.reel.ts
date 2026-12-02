// Docs demo: configuration. config list/get/set/unset, the global level, keys, compose's flags, init --alias, clean, notes.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#settings" }, async ({ page, comment, card }) => {
  await page.getByTestId("account-email").redact();
  await page.getByTestId("api-token").redact({ style: "blur" });

  comment("Every setting has a level: the workspace's flow reel dot json, your global configuration, or the default.");
  await card.intro({ kicker: "flow-reel", title: "Configuration", subtitle: "Settings, keys and the commands around them" });

  await card.chapter({ title: "How it works" });
  comment("Config list shows what applies here, and where each value comes from. Get prints one.");
  await card.terminal({ label: "zsh", title: "What applies here", lines: [
    { command: "npx flow-reel config list" },
    { output: "integration = playwright  (default)\nvoice.adapter = openrouter  (local)\nvoice.speaker = rex  (local)\nlimits.held = 15  (default)\nkeepRuns = 5  (default)\nbrand.accent = #5b8cff  (local)" },
    { command: "npx flow-reel config get voice.speaker" },
    { output: "rex" },
  ] });

  comment("Set and unset change the workspace's file, or with global, every workspace on this computer.");
  await card.terminal({ label: "zsh", title: "Set and unset", lines: [
    { command: "npx flow-reel config set voice '{\"adapter\":\"openai\",\"speaker\":\"nova\"}' --global" },
    { command: "npx flow-reel config set voice.speaker rex" },
    { command: "npx flow-reel config unset limits.held" },
  ] });

  comment("Keys live in your system keychain, never in a file. Key list shows their names only, and remove forgets one.");
  await card.terminal({ label: "zsh", title: "Keys", lines: [
    { command: "npx flow-reel key set OPENROUTER_API_KEY --global" },
    { output: "key (not shown): \nOPENROUTER_API_KEY (global) is saved in the system keychain, for https://openrouter.ai only" },
    { command: "npx flow-reel key list" },
    { output: "OPENROUTER_API_KEY  global  https://openrouter.ai  (the system keychain)" },
    { command: "npx flow-reel key remove OPENROUTER_API_KEY --global" },
  ] });

  comment("Compose takes flags for one run: another voice or speaker, no sound, another output folder. Save config keeps them.");
  await card.terminal({ label: "zsh", title: "For one compose", lines: [
    { command: "npx flow-reel compose reels/deploy.reel.ts --voice openai --speaker nova --save-config" },
    { command: "npx flow-reel compose reels/deploy.reel.ts --no-sound --out /tmp/reels" },
  ] });

  comment("And the housekeeping: init with an alias gives a workspace another name, clean frees old runs, notes prints a reel's open notes.");
  await card.terminal({ label: "zsh", title: "Housekeeping", lines: [
    { command: "npx flow-reel init --alias beacon-2" },
    { command: "npx flow-reel clean" },
    { output: "beacon/9   41.0 MB\nbeacon/10  38.2 MB\nRemove the files of these 2? Their journals and logs stay. [y/N]" },
    { command: "npx flow-reel notes deploy" },
  ] });

  await card.chapter({ title: "In action" });
  await page.getByText("Team, 12 seats").comment("A settings page, like Beacon's: one place, each value with where it comes from.").hover();
  await page.getByLabel("New password").comment("And a secret is typed unseen, just like a key.").fill("correct horse battery staple");

  comment("The studio's Settings page shows the same settings and keys, with a reset for each.");
  await card.outro({ title: "Configuration", url: "docs.codeonym.work/projects/flow-reel", links: ["config", "key", "Settings"] });
});
