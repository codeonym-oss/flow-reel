// Docs demo: sounds. Chained and standalone, the three groups, in Beacon.
import { script, Sounds } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card, sound }) => {
  comment("Clicks and typing make their own sounds. For the moments that matter, add one more.");
  await card.intro({ kicker: "flow-reel", title: "Sounds", subtitle: "Mark the moments that matter" });

  await card.chapter({ title: "How it works" });
  comment("Chain a sound on an element, and it plays with that element's action.");
  await card.code({ language: "ts", title: "Chained", kicker: "deploy.reel.ts", code:
    'await page.getByRole("link", { name: "Deploys" })\n  .sound(Sounds.navigation.OPEN)\n  .click();' });

  comment("Or play one on its own, right after the state it describes. Never before the wait.");
  await card.code({ language: "ts", title: "Standalone", kicker: "deploy.reel.ts", highlight: 2, code:
    'await page.getByRole("status").filter({ hasText: "passed" }).waitFor();\nsound(Sounds.feedback.SUCCESS);' });

  comment("There are eight, in three groups: feedback, navigation and controls.");
  await card.table({ title: "Sounds", columns: ["Group", "Sounds"], rows: [
    ["Sounds.feedback", "SUCCESS, ERROR, NOTIFICATION"],
    ["Sounds.navigation", "OPEN, CLOSE, BACK"],
    ["Sounds.controls", "TOGGLE, SELECT"],
  ] });

  await card.chapter({ title: "In action" });
  await page.getByRole("link", { name: "Deploys" }).comment("Opening a page plays open.").sound(Sounds.navigation.OPEN).click();
  await page.getByRole("button", { name: "Run tests" }).comment("Picking an action plays select.").sound(Sounds.controls.SELECT).click();
  await page.getByRole("status").filter({ hasText: "passed" }).waitFor({ timeout: 30_000 });
  sound(Sounds.feedback.SUCCESS);
  comment("And when every test passes, success.");
  await page.getByRole("status").hover();

  comment("Sounds sit under the voice, and never add a single frame.");
  await card.outro({ title: "Sounds", url: "docs.codeonym.work/projects/flow-reel", links: ["Sounds", "Script API"] });
});
