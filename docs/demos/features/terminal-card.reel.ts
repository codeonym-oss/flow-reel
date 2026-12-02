// Docs demo: card.terminal. Commands typed after a prompt, then their output.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#deploys" }, async ({ page, comment, card }) => {
  comment("For command line tools, the terminal card plays a session: each command typed, then what it printed.");
  await card.intro({ kicker: "flow-reel", title: "The terminal card", subtitle: "A session, typed for you" });

  await card.chapter({ title: "How it works" });
  comment("Give it lines, in order. A command is typed after the prompt. An output appears at once.");
  await card.code({ language: "ts", title: "Commands and outputs", kicker: "cli.reel.ts", code: [
    "await card.terminal({",
    '  label: "beacon",',
    "  lines: [",
    '    { command: "beacon deploy --version 3.2" },',
    '    { output: "Rolling out: eu ✓  us ✓  ap ✓" },',
    "  ],",
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("From the terminal, one command ships a release. Another checks on it.");
  await card.terminal({ label: "beacon", title: "Deploy from the terminal", lines: [
    { command: "beacon deploy --version 3.2" },
    { output: "Building image… done\nPushing… done\nRolling out: eu ✓  us ✓  ap ✓" },
    { command: "beacon status" },
    { output: "v3.2 live in 3 regions, 0 errors" },
  ] });
  await page.getByRole("button", { name: "Deploy now" }).comment("The same release, from the app.").click();
  await page.getByRole("status").filter({ hasText: "Deploy finished" }).waitFor({ timeout: 30_000 });

  comment("Change the prompt, the tab's name, or show the whole session at once.");
  await card.outro({ title: "The terminal card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.terminal"] });
});
