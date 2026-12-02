// Docs demo: card.table. Rows one after another, numbers aligned, a row marked.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Plans, limits, comparisons: some things are tables. The table card shows one, row by row.");
  await card.intro({ kicker: "flow-reel", title: "The table card", subtitle: "Rows, revealed one by one" });

  await card.chapter({ title: "How it works" });
  comment("Give it columns and rows. Numbers line up on the right, and highlight marks one row in your accent.");
  await card.code({ language: "ts", title: "Columns and rows", kicker: "pricing.reel.ts", highlight: 6, code: [
    "await card.table({",
    '  columns: ["Plan", "Seats", "Price"],',
    '  rows: [["Solo", 1, "$0"],',
    '         ["Team", 12, "$49"],',
    '         ["Business", 50, "$199"]],',
    "  highlight: 2,",
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Here are Beacon's plans. Most teams pick Team.");
  await card.table({ title: "Plans", columns: ["Plan", "Seats", "Deploys a month", "Price"],
    rows: [["Solo", 1, 100, "$0"], ["Team", 12, 2000, "$49"], ["Business", 50, 20000, "$199"], ["Enterprise", 500, 250000, "Ask us"]],
    highlight: 2 });
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByText("Team, 12 seats").comment("And this account is on Team, with twelve seats.").hover();

  comment("Up to six columns and ten rows.");
  await card.outro({ title: "The table card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.table"] });
});
