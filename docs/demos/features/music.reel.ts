// Docs demo: music. A track under the whole reel, looped and faded, lowered under the voice.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/", music: { file: "sounds/pad.wav", volume: 0.8 } }, async ({ page, comment, card }) => {
  comment("A quiet track under a reel makes it feel finished. You are hearing one now.");
  await card.intro({ kicker: "flow-reel", title: "Music", subtitle: "A track under the whole reel" });

  await card.chapter({ title: "How it works" });
  comment("Name an audio file in your scripts folder. Volume is optional, from zero to one.");
  await card.code({ language: "ts", title: "The music option", kicker: "tour.reel.ts", highlight: 3, code: [
    "export default script({",
    '  url: "http://localhost:4173",',
    '  music: { file: "sounds/pad.wav", volume: 0.8 },',
    "}, async ({ page, comment }) => { /* … */ });",
  ].join("\n") });

  comment("It loops or is cut to the reel's length, fades in and out, and drops lower whenever the voice speaks.");
  await card.steps({ title: "How it's mixed", steps: ["Looped to the reel's length", "Faded in and out", "Lowered under the voice"] });

  await card.chapter({ title: "In action" });
  await page.getByRole("region", { name: "Requests per day" }).comment("Listen to it under this line.").hover();
  await page.getByRole("link", { name: "Deploys" }).click();
  await page.getByRole("link", { name: "Settings" }).click();
  await page.getByRole("link", { name: "Overview" }).comment("And how it comes up a little between lines.").click();

  comment("Bring a track you may use. flow-reel ships none, and the no-sound flag mutes it.");
  await card.outro({ title: "Music", url: "docs.codeonym.work/projects/flow-reel", links: ["Sounds", "Music"] });
});
