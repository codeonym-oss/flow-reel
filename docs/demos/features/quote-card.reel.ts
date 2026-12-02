// Docs demo: card.quote. A short quote with a round picture; a long one, whose words get smaller.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Nothing sells a feature like the people who use it. The quote card shows what they said.");
  await card.intro({ kicker: "flow-reel", title: "The quote card", subtitle: "In their words" });

  await card.chapter({ title: "How it works" });
  comment("Give it the quote, who said it, and a picture if you have one. The longer the quote, the smaller its words.");
  await card.code({ language: "ts", title: "A quote", kicker: "launch.reel.ts", code: [
    "await card.quote({",
    '  quote: "We deploy on Fridays now.",',
    '  author: "Grace Okafor",',
    '  role: "Head of platform, Northwind",',
    '  image: "shots/avatar.svg",',
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Here is what one team said after a month.");
  await card.quote({ quote: "We deploy on Fridays now.", author: "Grace Okafor", role: "Head of platform, Northwind", image: "shots/avatar.svg" });
  comment("And another, at more length.");
  await card.quote({ quote: "Before Beacon, a release meant a checklist, a call and a long evening. Now anyone on the team can ship, and if a region looks unhealthy it rolls itself back before we even notice.",
    author: "Sam Rivera", theme: "paper" });
  await page.getByLabel("Deploys this week").comment("Forty-two deploys this week, and nobody stayed late.").hover();

  comment("Real words, from real people, right after the feature they praise.");
  await card.outro({ title: "The quote card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.quote"] });
});
