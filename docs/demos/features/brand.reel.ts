// Docs demo: brand. Theme, accent, logo, fonts and transitions in flow-reel.json, for every reel in the workspace.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card, lowerThird }) => {
  comment("Your reels should look like your product. The brand sets that once, for every reel in the workspace.");
  await card.intro({ kicker: "flow-reel", title: "Brand", subtitle: "Your colours, your logo, your fonts" });

  await card.chapter({ title: "How it works" });
  comment("Add a brand to flow-reel.json: a theme, an accent colour, a logo, fonts, and default transitions.");
  await card.code({ language: "json", title: "flow-reel.json", kicker: "brand", highlight: "3-4", code: [
    '"brand": {',
    '  "theme": "ink",',
    '  "accent": "#5b8cff",',
    '  "logo": "shots/logo.svg",',
    '  "fonts": { "heading": "brand/Display.woff2" },',
    '  "enter": "fade", "exit": "fade"',
    "}",
  ].join("\n") });

  comment("Cards, overlays and the skip card all follow it. A card's own options still win.");
  await card.table({ title: "What the brand sets", columns: ["Key", "Values"], rows: [
    ["theme", "ink, paper, ocean, ember"], ["accent", "any #rrggbb colour"], ["logo", "SVG, PNG, JPEG or WebP"],
    ["fonts", "WOFF2, WOFF, TTF or OTF"], ["enter, exit", "fade, slide, wipe, zoom, blur, iris, cut"],
  ] });

  await card.chapter({ title: "In action" });
  comment("This workspace's brand is Beacon blue, with Beacon's logo on the intro and the outro.");
  await lowerThird({ title: "Overview", subtitle: "In Beacon blue" });
  await page.getByRole("region", { name: "Requests per day" }).callout("The same blue", { detail: "Overlays take the accent too" });

  comment("One brand per workspace, so every reel matches.");
  await card.outro({ title: "Brand", url: "docs.codeonym.work/projects/flow-reel", links: ["Brand", "Configuration"] });
});
