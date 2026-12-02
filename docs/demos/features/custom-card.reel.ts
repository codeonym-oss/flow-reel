// Docs demo: card.custom and the script's options. Your own HTML card with props, and url, viewport, autoZoom.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#settings", viewport: [1600, 900] }, async ({ page, comment, card }) => {
  await page.getByTestId("account-email").redact();
  await page.getByTestId("api-token").redact({ style: "blur" });

  comment("When no built-in card fits, make your own. A custom card is an HTML page in your scripts folder.");
  await card.intro({ kicker: "flow-reel", title: "Custom cards", subtitle: "Your HTML, drawn frame by frame" });

  await card.chapter({ title: "How it works" });
  comment("Mark elements with data prop, and they are filled from the props you pass. Classes like fr enter animate them in.");
  await card.code({ language: "html", title: "cards/pricing.html", kicker: "the page", highlight: "3", code:
    '<div class="fr-card">\n  <span class="fr-kicker fr-enter">Pricing</span>\n  <h1 class="fr-title fr-enter fr-d1" data-prop="plan">Plan</h1>\n  <b class="price">$<span id="price">0</span></b>\n</div>' });

  comment("Your script reads its props from window dot flow reel. Animations run on a frozen clock, so every take matches.");
  await card.code({ language: "ts", title: "Show it", kicker: "pricing.reel.ts", code:
    'await card.custom("cards/pricing.html",\n  { plan: "Team", price: 12 },\n  { enter: "zoom", ms: 4000 });' });

  comment("The script's options set the start page, the size of the screen, and whether clicks zoom on their own.");
  await card.code({ language: "ts", title: "The script's options", kicker: "pricing.reel.ts", code:
    'export default script({\n  url: "http://localhost:4173/#settings",\n  viewport: [1600, 900],\n  autoZoom: true,\n  date: "2026-01-05",\n  music: { file: "sounds/bed.mp3", volume: 0.2 },\n}, async ({ page, card }) => { … });' });

  await card.chapter({ title: "In action" });
  comment("This reel was recorded at sixteen hundred by nine hundred. Here is Beacon's plan, on its own card.");
  await card.custom("cards/pricing.html", { plan: "Team", price: 12 }, { enter: "zoom", ms: 4000 });
  await page.getByText("Team, 12 seats").comment("And back in the app, the same plan, twelve seats.").hover();

  comment("The network is off for a custom card, so everything it needs lives next to your scripts.");
  await card.outro({ title: "Custom cards", url: "docs.codeonym.work/projects/flow-reel", links: ["card.custom", "script() options"] });
});
