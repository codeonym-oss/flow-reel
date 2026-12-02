// Docs demo: card.steps. A line draws itself across numbered dots; then all at once.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("A process is easier to follow one step at a time. The steps card draws it that way.");
  await card.intro({ kicker: "flow-reel", title: "The steps card", subtitle: "A process, step by step" });

  await card.chapter({ title: "How it works" });
  comment("Give it two to six short steps. A line draws itself, and each step shows as the line reaches it.");
  await card.code({ language: "ts", title: "Two to six steps", kicker: "onboarding.reel.ts", code: [
    "await card.steps({",
    '  title: "Four steps to your first deploy",',
    '  steps: ["Connect your repository", "Pick your regions",',
    '          "Set an alert", "Deploy"],',
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Getting started with Beacon takes four steps: connect your repository, pick your regions, set an alert, and deploy.");
  await card.steps({ kicker: "Getting started", title: "Four steps to your first deploy",
    steps: ["Connect your repository", "Pick your regions", "Set an alert", "Deploy"] });
  comment("And a release always goes the same way.");
  await card.steps({ title: "Every release", steps: ["Build", "Roll out", "Check"], reveal: "none", theme: "ocean" });
  await page.getByRole("link", { name: "Deploys" }).comment("Here is the last step, in the app.").click();
  await page.getByRole("button", { name: "Deploy now" }).click();

  comment("Reveal none shows every step from the start.");
  await card.outro({ title: "The steps card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.steps"] });
});
