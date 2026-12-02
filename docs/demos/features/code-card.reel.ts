// Docs demo: card.code. Part of a file with lines picked out, revealed line by line; inline code typed.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#deploys" }, async ({ page, comment, card }) => {
  comment("Sometimes the best way to explain a feature is the code behind it. The code card shows it, highlighted.");
  await card.intro({ kicker: "flow-reel", title: "The code card", subtitle: "Real code, in your reel" });

  await card.chapter({ title: "How it works" });
  comment("Point it at a file, choose the lines to show, and the lines to pick out.");
  await card.code({ language: "ts", title: "From a file", kicker: "rollout.reel.ts", highlight: "2-3", code:
    'await card.code({\n  file: "snippets/deploy.ts", lines: "6-17",\n  highlight: "11-15", title: "Rolling out",\n});' });

  comment("Or write the code inline. It appears line by line, typed, or all at once.");
  await card.code({ language: "ts", title: "Inline", kicker: "install.reel.ts", highlight: 3, code:
    'await card.code({\n  code: "npm install --global @beacon/cli",\n  language: "shell", reveal: "type",\n});' });

  await card.chapter({ title: "In action" });
  comment("Here is how a Beacon release rolls out: one region at a time, rolled back if its health check fails.");
  await card.code({ file: "snippets/deploy.ts", lines: "6-17", highlight: "11-15", title: "Rolling out", kicker: "deploy.ts" });
  comment("To try it, install the command line tool.");
  await card.code({ code: "npm install --global @beacon/cli", language: "shell", reveal: "type", label: "Terminal" });
  await page.getByRole("button", { name: "Deploy now" }).comment("Then ship, from the app or the terminal.").click();

  comment("Any language Shiki knows works, and it runs offline.");
  await card.outro({ title: "The code card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.code"] });
});
