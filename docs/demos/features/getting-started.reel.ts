// Docs demo: getting started. Install, init, a first script, compose, and the script playing in the app.
import { script, Sounds } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card, sound }) => {
  comment("flow-reel turns a short script into a narrated video of your app. We call that video a reel.");
  await card.intro({ kicker: "flow-reel", title: "Your first reel", subtitle: "From a script to a narrated video" });

  await card.chapter({ title: "Set up" });
  comment("Install it in your project, then run init. Your project becomes a workspace, with a folder for scripts and one for reels.");
  await card.terminal({ label: "zsh", title: "Two commands", lines: [
    { command: "npm install --save-dev flow-reel" },
    { command: 'npx flow-reel init --title "Beacon"' },
    { output: "Beacon (beacon) is a workspace now: flow-reel.json\nScripts go in reels/ as <name>.reel.ts; reels are written to reels/out/" },
  ] });

  await card.chapter({ title: "Write a script" });
  comment("A script is Playwright, with words added. Each comment is spoken while the steps after it play.");
  await card.code({ label: "reels/deploy.reel.ts", language: "ts", highlight: "4,6", title: "A script", code: [
    'export default script({ url: "http://localhost:4173" }, async ({ page, comment }) => {',
    '  await page.getByRole("link", { name: "Deploys" }).click();',
    "",
    '  comment("Ship a release with one click.");',
    '  await page.getByRole("button", { name: "Deploy now" }).click();',
    '  await page.getByRole("status").filter({ hasText: "finished" }).waitFor();',
    "});",
  ].join("\n") });

  await card.chapter({ title: "Compose" });
  comment("Compose records the app, voices the comments and renders the reel, all inside one Docker image.");
  await card.terminal({ label: "zsh", title: "One more command", lines: [
    { command: "npx flow-reel compose reels/deploy.reel.ts" },
    { output: "recording\nvoicing\nplanning\nrendering\npublishing\ncomposed reels/out/deploy.reel" },
  ] });

  await card.chapter({ title: "The reel" });
  await page.getByRole("link", { name: "Deploys" }).comment("And here is that script, playing in the app.").click();
  await page.getByRole("button", { name: "Deploy now" }).comment("Ship a release with one click.").click();
  await page.getByRole("status").filter({ hasText: "Deploy finished" }).waitFor({ timeout: 30_000 });
  sound(Sounds.feedback.SUCCESS);

  comment("That's a reel: a video, captions, and every file it was made from.");
  await card.outro({ title: "Make your first reel", url: "docs.codeonym.work/projects/flow-reel", links: ["Quickstart", "Script API"] });
});
