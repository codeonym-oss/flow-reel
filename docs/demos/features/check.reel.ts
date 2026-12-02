// Docs demo: check. Replays a script's steps in the app, with no voice and no video.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#settings" }, async ({ page, comment, card }) => {
  comment("Apps change. A button is renamed, and a script breaks. Check tells you before your next compose does.");
  await card.intro({ kicker: "flow-reel", title: "Check a script", subtitle: "Does it still work in the app?" });

  await card.chapter({ title: "How it works" });
  comment("A check replays the script's steps in the app, with no capture, no voice and no video. It takes as long as the script.");
  await card.terminal({ label: "zsh", title: "Every step worked", lines: [
    { command: "npx flow-reel check reels/settings.reel.ts" },
    { output: "checking\n  step 1: Your account's email and token never show in a reel.\n  step 2: Neither does a password you type.\nchecked settings: every step worked in the app" },
  ] });

  comment("When a step fails, the check names it, and keeps a picture of the page as it failed.");
  await card.feature({ title: "When a step fails", points: ["The step is named", "What it looked for, and what was there", "A picture of the page"] });

  comment("The studio can check every reel on its own, each night or each Monday.");
  await card.code({ language: "json", title: "Nightly checks", kicker: "flow-reel.json", code: '"checks": { "every": "night", "at": "02:00" }' });

  await card.chapter({ title: "In action" });
  await page.getByText("Team, 12 seats").comment("A check clicks and types for real, like this.").hover();
  await page.getByLabel("New password").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Save password" }).click();
  await page.getByRole("status").filter({ hasText: "saved" }).waitFor();

  comment("Turn nightly checks on only for apps that are safe to use every night.");
  await card.outro({ title: "Check a script", url: "docs.codeonym.work/projects/flow-reel", links: ["Runs", "check"] });
});
