// Docs demo: long waits. speedUp plays a deploy faster with a badge; skip cuts the tests, with a clock, then a bar.
import { script, Sounds } from "flow-reel";

export default script({ url: "http://localhost:4173/#deploys" }, async ({ page, comment, card, sound, speedUp, skip }) => {
  comment("Real apps make you wait: builds, deploys, test runs. A reel shouldn't.");
  await card.intro({ kicker: "flow-reel", title: "Long waits", subtitle: "Speed them up, or skip them" });

  await card.chapter({ title: "How it works" });
  comment("speedUp plays a wait faster, with a badge that says how much. Up to sixteen times.");
  await card.code({ language: "ts", title: "Speed up a wait", kicker: "deploy.reel.ts", highlight: 2, code: [
    'await page.getByRole("button", { name: "Deploy now" }).click();',
    'await speedUp(4, () => page.getByText("Deploy finished").waitFor());',
  ].join("\n") });

  comment("skip cuts a wait out, and shows how long it was: as a clock, or as a bar.");
  await card.code({ language: "ts", title: "Skip a wait", kicker: "tests.reel.ts", highlight: "2-3", code: [
    'await page.getByRole("button", { name: "Run tests" }).click();',
    'await skip(() => page.getByText("passed").waitFor(),',
    '  { style: "bar", label: "Tests ran for {duration}" });',
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("A deploy, four times faster.");
  await page.getByRole("button", { name: "Deploy now" }).click();
  await speedUp(4, () => page.getByRole("status").filter({ hasText: "Deploy finished" }).waitFor({ timeout: 30_000 }));
  sound(Sounds.feedback.SUCCESS);

  comment("The tests take longer, so we skip straight to the result.");
  await page.getByRole("button", { name: "Run tests" }).click();
  await skip(() => page.getByRole("status").filter({ hasText: "passed" }).waitFor({ timeout: 30_000 }));

  comment("Once more, with a bar.");
  await page.getByRole("button", { name: "Run tests" }).click();
  await skip(() => page.getByRole("status").filter({ hasText: "passed" }).waitFor({ timeout: 30_000 }), { style: "bar", label: "Tests ran for {duration}" });

  comment("The wait still happens in the app. Only the reel is shorter.");
  await card.outro({ title: "Long waits", url: "docs.codeonym.work/projects/flow-reel", links: ["Direct the picture", "speedUp", "skip"] });
});
