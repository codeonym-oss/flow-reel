// Docs demo: runs. Detach, watch, wait, cancel, resume and the history.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#deploys" }, async ({ page, comment, card, speedUp }) => {
  comment("Every compose is a run. It keeps going on its own, even if you close the terminal.");
  await card.intro({ kicker: "flow-reel", title: "Runs", subtitle: "Start it, leave it, come back" });

  await card.chapter({ title: "How it works" });
  comment("Detach starts a run and hands the terminal back at once. Watch follows it. Wait returns when it ends.");
  await card.terminal({ label: "zsh", title: "Detach, watch, wait", lines: [
    { command: "npx flow-reel compose reels/deploy.reel.ts --detach" },
    { output: "beacon/12 is composing deploy" },
    { command: "npx flow-reel watch deploy" },
    { output: "recording\nvoicing\n^C beacon/12 is still running" },
    { command: "npx flow-reel wait deploy" },
  ] });

  comment("A run that stops goes on from where it was. Recording, voicing and planning are never done twice.");
  await card.terminal({ label: "zsh", title: "Resume", lines: [
    { command: "npx flow-reel runs" },
    { output: "beacon/12  deploy  2026-11-30 21:02  stopped  `flow-reel resume 12` goes on from its render phase" },
    { command: "npx flow-reel resume deploy" },
    { output: "recording: already done\nvoicing: already done\nplanning: already done\nrendering\npublishing" },
  ] });

  comment("Two runs take turns at the heavy work, so your computer stays usable.");
  await card.steps({ title: "Two runs at once", steps: ["The first records", "The second waits its turn", "Then both finish"] });

  await card.chapter({ title: "In action" });
  comment("A run is like this deploy: you start it, and it gets on with it.");
  await page.getByRole("button", { name: "Deploy now" }).click();
  await speedUp(4, () => page.getByRole("status").filter({ hasText: "Deploy finished" }).waitFor({ timeout: 30_000 }));
  await page.getByLabel("Deploy log").comment("And every phase is logged, for logs to print later.").hover();

  comment("Cancel ends a run. Clean frees its files and keeps its history.");
  await card.outro({ title: "Runs", url: "docs.codeonym.work/projects/flow-reel", links: ["Runs", "CLI"] });
});
