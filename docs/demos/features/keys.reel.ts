// Docs demo: keys. Shortcuts show as keycaps at the bottom of the screen.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Keyboard shortcuts are invisible on screen. flow-reel shows them as keycaps.");
  await card.intro({ kicker: "flow-reel", title: "Keys", subtitle: "Shortcuts you can see" });

  await card.chapter({ title: "How it works" });
  comment("Every press shows its keys at the bottom of the screen. Plain typing shows nothing, so text stays readable.");
  await card.code({ language: "ts", title: "Press, and it shows", kicker: "palette.reel.ts", highlight: "1,3-5", code: [
    'await page.getByRole("main").press("Control+K");',
    'await page.getByLabel("Search commands").fill("go to"); // no keycaps',
    'await page.keyboard.press("ArrowDown");',
    'await page.keyboard.press("Enter");',
    'await page.keyboard.press("Escape");',
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Control K opens Beacon's commands from anywhere.");
  await page.getByRole("main").press("Control+K");
  comment("Type to filter, then pick one with the arrows, and Enter.");
  await page.getByLabel("Search commands").fill("go to");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await page.getByRole("heading", { name: "Settings" }).waitFor();
  comment("And Escape closes it again.");
  await page.getByRole("main").press("Control+K");
  await page.keyboard.press("Escape");

  comment("Viewers see exactly what you pressed, so they can do it too.");
  await card.outro({ title: "Keys", url: "docs.codeonym.work/projects/flow-reel", links: ["Overlays", "Keys"] });
});
