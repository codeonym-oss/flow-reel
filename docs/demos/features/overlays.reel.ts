// Docs demo: overlays. A lower third, a callout with a detail, a highlight.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card, lowerThird }) => {
  comment("Overlays point things out on top of your app, without leaving it.");
  await card.intro({ kicker: "flow-reel", title: "Overlays", subtitle: "Name it, point at it, light it up" });

  await card.chapter({ title: "How it works" });
  comment("A lower third names where you are. A callout points at an element, with a short detail.");
  await card.code({ language: "ts", title: "Lower third and callout", kicker: "overview.reel.ts", code: [
    'await lowerThird({ title: "Overview", subtitle: "Beacon 3" });',
    "",
    'await page.getByRole("region", { name: "Requests per day" })',
    '  .callout("Requests per day", { detail: "Newest on the right" });',
  ].join("\n") });

  comment("A highlight dims everything else, so one element stands out.");
  await card.code({ language: "ts", title: "Highlight", kicker: "overview.reel.ts", code: 'await page.getByRole("row", { name: /billing/ }).highlight();' });

  await card.chapter({ title: "In action" });
  comment("This is Beacon's overview.");
  await lowerThird({ title: "Overview", subtitle: "Beacon 3" });
  comment("The chart shows requests per day, for the last week.");
  await page.getByRole("region", { name: "Requests per day" }).callout("Requests per day", { detail: "Seven days, newest on the right" });
  comment("And billing has an open incident.");
  await page.getByRole("row", { name: /billing/ }).highlight();

  comment("Each overlay stays until the next action, and takes your brand's colours.");
  await card.outro({ title: "Overlays", url: "docs.codeonym.work/projects/flow-reel", links: ["Overlays", "Script API"] });
});
