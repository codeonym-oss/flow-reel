// Docs demo: card.formula. TeX drawn with KaTeX, from a file and inline.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("When a feature rests on a formula, show the formula. The formula card draws TeX, offline.");
  await card.intro({ kicker: "flow-reel", title: "The formula card", subtitle: "TeX, drawn with KaTeX" });

  await card.chapter({ title: "How it works" });
  comment("Write the TeX inline, or keep it in a file. A blank line starts the next formula, up to six.");
  await card.code({ language: "ts", title: "Inline, or a file", kicker: "metrics.reel.ts", code: [
    'await card.formula({ file: "snippets/latency.tex", title: "What Beacon measures" });',
    "",
    "await card.formula({",
    "  formula: String.raw`\\text{uptime} = \\frac{\\text{minutes up}}{\\text{minutes}}`,",
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Beacon's alerts start from two numbers: the ninety-ninth percentile, and the error budget.");
  await card.formula({ file: "snippets/latency.tex", title: "What Beacon measures" });
  comment("And uptime is the share of minutes the service answered.");
  await card.formula({ formula: String.raw`\text{uptime} = \frac{\text{minutes up}}{\text{minutes in the month}} = 99.98\%`, reveal: "none", theme: "paper" });
  await page.getByLabel("Uptime").comment("Which is the number on Beacon's overview.").zoomIn().hover();

  comment("TeX that KaTeX can't read fails right where you wrote it, with its message.");
  await card.outro({ title: "The formula card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.formula"] });
});
