// Docs demo: steps and comments. Standalone and chained comments, and how a step holds for its voice.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Every reel is made of steps, and every step starts with a comment: a line the voice speaks.");
  await card.intro({ kicker: "flow-reel", title: "Steps and comments", subtitle: "What the voice says, and when" });

  await card.chapter({ title: "How it works" });
  comment("Call comment on its own, and it is spoken over whatever comes next: a click, a card, or a wait.");
  await card.code({ label: "standalone", language: "ts", title: "A comment on its own", code: [
    'comment("Open the deploys page.");',
    'await page.getByRole("link", { name: "Deploys" }).click();',
  ].join("\n") });

  comment("Or chain it on the element. The step then opens right at that element's next action.");
  await card.code({ label: "chained", language: "ts", title: "A comment on an element", code: [
    'await page.getByRole("link", { name: "Deploys" })',
    '  .comment("Open the deploys page.")',
    "  .click();",
  ].join("\n") });

  comment("The video holds each step's last frame until its comment is spoken. Speech is never cut off.");
  await card.steps({ title: "One step", steps: ["A comment opens it", "Its actions play", "The picture holds for the voice"] });

  await card.chapter({ title: "In action" });
  await page.getByRole("region", { name: "Requests per day" }).comment("This step is a hover on the chart.").hover();
  await page.getByRole("link", { name: "Deploys" }).comment("This one opens the deploys page.").click();
  comment("And this one runs the tests, then waits for them to pass.");
  await page.getByRole("button", { name: "Run tests" }).click();
  await page.getByRole("status").filter({ hasText: "passed" }).waitFor({ timeout: 30_000 });

  comment("Write what you would say, next to what you would do.");
  await card.outro({ title: "Steps and comments", url: "docs.codeonym.work/projects/flow-reel", links: ["Scripts", "Script API"] });
});
