// Docs demo: the picture. Automatic polish, zoomIn held across steps, zoomOut, flash.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("flow-reel directs the camera for you. When you want more, you say where to look.");
  await card.intro({ kicker: "flow-reel", title: "Zoom and flash", subtitle: "Direct the picture" });

  await card.chapter({ title: "How it works" });
  comment("Without a word, you get a drawn cursor, a ripple on each click, and a gentle zoom on activity.");
  await card.feature({ title: "Automatic polish", points: ["A drawn cursor", "Click ripples", "Zoom on clicks and typing", "The camera follows the pointer"] });

  comment("zoomIn holds the camera on an element, across steps, until zoomOut. flash marks a click.");
  await card.code({ language: "ts", title: "Effects", kicker: "overview.reel.ts", highlight: "2,5", code: [
    'await page.getByLabel("Uptime")',
    "  .zoomIn({ scale: 1.5 })",
    "  .hover();",
    'await page.getByLabel("Error rate").hover(); // still zoomed in',
    'await page.getByRole("link", { name: "Deploys" }).zoomOut().click();',
    'await page.getByRole("button", { name: "Run tests" }).flash().click();',
  ].join("\n") });

  await card.chapter({ title: "In action" });
  await page.getByLabel("Uptime").comment("Zoom in on uptime.").zoomIn({ scale: 1.5 }).hover();
  await page.getByLabel("Error rate").comment("The camera stays close as we move to the error rate.").hover();
  await page.getByRole("link", { name: "Deploys" }).comment("Zoom out as we leave the page.").zoomOut().click();
  await page.getByRole("button", { name: "Run tests" }).comment("And a flash, right on the click.").flash({ color: "#5b8cff" }).click();
  await page.getByRole("status").filter({ hasText: "passed" }).waitFor({ timeout: 30_000 });

  comment("Turn automatic zoom off with autoZoom false. The cursor and your own zooms stay.");
  await card.outro({ title: "Zoom and flash", url: "docs.codeonym.work/projects/flow-reel", links: ["Direct the picture", "Script API"] });
});
