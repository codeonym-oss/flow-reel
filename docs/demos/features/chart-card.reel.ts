// Docs demo: card.chart. Bar, line and donut, from the script's data, growing.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Numbers land better as a chart. The chart card draws one from your script's data, and grows it.");
  await card.intro({ kicker: "flow-reel", title: "The chart card", subtitle: "Bars, lines and donuts" });

  await card.chapter({ title: "How it works" });
  comment("Pick a kind, give the labels and one or more series. A unit is written after each value.");
  await card.code({ language: "ts", title: "Data in, chart out", kicker: "growth.reel.ts", highlight: "2,4", code: [
    "await card.chart({",
    '  kind: "bar", unit: "k",',
    '  labels: ["Mon", "Tue", "Wed", "Thu", "Fri"],',
    "  series: [{ values: [320, 410, 380, 520, 610] }],",
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Requests grew almost every day this week.");
  await card.chart({ kind: "bar", title: "Requests per day", unit: "k", labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    series: [{ values: [320, 410, 380, 520, 610, 580, 720] }] });
  comment("Deploys got faster this year, while last year's stayed flat.");
  await card.chart({ kind: "line", title: "Minutes per deploy", unit: "min", labels: ["Jan", "Feb", "Mar", "Apr", "May", "Jun"],
    series: [{ name: "This year", values: [14, 11, 9, 6, 4, 2] }, { name: "Last year", values: [15, 15, 14, 15, 14, 15] }] });
  comment("And most traffic comes from Europe.");
  await card.chart({ kind: "donut", title: "Traffic by region", unit: "%", labels: ["Europe", "Americas", "Asia"], series: [{ values: [54, 31, 15] }] });
  await page.getByRole("region", { name: "Requests per day" }).comment("The same week, live in the app.").hover();

  comment("Up to six series, with a legend when there are several.");
  await card.outro({ title: "The chart card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.chart"] });
});
