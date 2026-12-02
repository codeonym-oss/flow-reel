// Docs demo: a fixed date. The page starts on the same day on every compose.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/", date: "2026-03-14T09:00:00Z" }, async ({ page, comment, card }) => {
  comment("Dates on screen change every day, so the same script makes a different reel tomorrow.");
  await card.intro({ kicker: "flow-reel", title: "A fixed date", subtitle: "The same day, on every compose" });

  await card.chapter({ title: "How it works" });
  comment("Give the script a date. The page starts on it, and its clock runs on from there.");
  await card.code({ language: "ts", title: "One option", kicker: "overview.reel.ts", highlight: 3, code: [
    "export default script({",
    '  url: "http://localhost:4173",',
    '  date: "2026-03-14T09:00:00Z",',
    "}, async ({ page, comment }) => { /* … */ });",
  ].join("\n") });

  comment("It's useful for screenshots in the docs, for comparing two reels, and for apps that greet you by the day.");
  await card.feature({ title: "Why fix the date", points: ["Docs that don't age", "Reels you can compare", "Timers and calendars that match the script"] });

  await card.chapter({ title: "In action" });
  await page.getByLabel("Today").comment("Whenever this reel is made, Beacon says it is Saturday, the fourteenth of March.").zoomIn().hover();
  await page.getByLabel("Uptime").comment("Everything else in the app works as usual.").zoomOut().hover();

  comment("One line, and your reels stop drifting.");
  await card.outro({ title: "A fixed date", url: "docs.codeonym.work/projects/flow-reel", links: ["Scripts", "Script API"] });
});
