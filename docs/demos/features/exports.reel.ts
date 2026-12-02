// Docs demo: exports. Markdown for the docs, a GIF, and a vertical or square reel that follows the camera.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("One reel, many places: docs, a pull request, a phone screen. Export makes each one from the same reel.");
  await card.intro({ kicker: "flow-reel", title: "Exports", subtitle: "Markdown, GIF, vertical and square" });

  await card.chapter({ title: "How it works" });
  comment("Markdown for your docs, a GIF for a pull request, and a vertical or square video for social.");
  await card.terminal({ label: "zsh", title: "One flag each", lines: [
    { command: "npx flow-reel export reels/tour.reel.ts --md" },
    { output: "wrote reels/out/tour.md" },
    { command: "npx flow-reel export reels/tour.reel.ts --gif" },
    { command: "npx flow-reel export reels/tour.reel.ts --vertical" },
    { command: "npx flow-reel export reels/tour.reel.ts --square" },
  ] });

  comment("Vertical and square follow where the camera looks, so the crop keeps the action in frame. Captions are burned in.");
  await card.feature({ title: "Vertical and square", points: ["Cropped along the camera", "Captions burned in", "Written beside the reel"] });

  await card.chapter({ title: "In action" });
  await page.getByLabel("Uptime").comment("Watch the camera: top left, uptime.").zoomIn().hover();
  await page.getByRole("row", { name: /billing/ }).comment("Bottom right, an open incident. A vertical crop follows it there.").hover();
  await page.getByRole("link", { name: "Deploys" }).comment("Then left, to the deploys page.").zoomOut().click();

  comment("The studio's Share tab makes them too, with a click.");
  await card.outro({ title: "Exports", url: "docs.codeonym.work/projects/flow-reel", links: ["Runs", "export", "Embed a reel"] });
});
