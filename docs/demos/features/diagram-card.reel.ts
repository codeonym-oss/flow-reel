// Docs demo: card.diagram. Mermaid from a file, built part by part; an inline sequence diagram.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#deploys" }, async ({ page, comment, card }) => {
  comment("Some ideas are easier to draw than to say. The diagram card draws Mermaid, right in the reel.");
  await card.intro({ kicker: "flow-reel", title: "The diagram card", subtitle: "Mermaid, built part by part" });

  await card.chapter({ title: "How it works" });
  comment("Point it at a Mermaid file, or write the diagram inline. It builds itself, one part after another.");
  await card.code({ language: "ts", title: "A file, or inline", kicker: "rollout.reel.ts", code: [
    'await card.diagram({ file: "snippets/rollout.mmd", title: "The rollout" });',
    "",
    "await card.diagram({ diagram: `sequenceDiagram",
    "  Beacon->>eu: roll out v3.2",
    "  eu-->>Beacon: health check failed` });",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("A push builds an image, then rolls out region by region, until it is live.");
  await card.diagram({ file: "snippets/rollout.mmd", title: "The rollout" });
  comment("When a health check fails, Beacon rolls that region back on its own, and tells you.");
  await card.diagram({ kicker: "Safety", title: "Rolling back", diagram: `sequenceDiagram
  Beacon->>eu: roll out v3.2
  eu-->>Beacon: health check failed
  Beacon->>eu: roll back to v3.1
  Beacon->>You: alert` });
  await page.getByRole("button", { name: "Deploy now" }).comment("Which is exactly what this button starts.").click();

  comment("Flowcharts, sequences, states and more, drawn offline in your theme.");
  await card.outro({ title: "The diagram card", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "card.diagram"] });
});
