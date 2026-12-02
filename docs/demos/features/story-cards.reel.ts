// Docs demo: the story cards. intro, chapter, feature, compare, image and outro.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("Cards are full-screen slides between the steps. They tell the story around your app.");
  await card.intro({ kicker: "flow-reel", title: "Story cards", subtitle: "Open, divide, explain, close" });

  await card.chapter({ title: "How it works" });
  comment("Six cards shape a reel: an intro, chapters, a feature list, a before and after, an image, and an outro.");
  await card.code({ language: "ts", title: "Six cards", kicker: "launch.reel.ts", code: [
    'await card.intro({ kicker: "Beacon 3", title: "Deploys, without the drama" });',
    'await card.chapter({ title: "The overview" });',
    'await card.feature({ title: "One screen", points: ["Uptime", "Requests"] });',
    'await card.compare({ before: "shots/before.svg", after: "shots/after.svg" });',
    'await card.image("shots/phone.svg", { frame: "phone" });',
    'await card.outro({ title: "Try Beacon 3", url: "beacon.example/try" });',
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Here they are, for a made-up release. An intro opens the reel.");
  await card.intro({ kicker: "Beacon 3", title: "Deploys, without the drama", subtitle: "Ship, watch, roll back" });
  await page.getByRole("region", { name: "Requests per day" }).comment("Steps in the app sit between them.").hover();
  comment("A feature card lists what's new, next to a picture.");
  await card.feature({ title: "One screen", points: ["Uptime at a glance", "Requests per day", "Open incidents"], image: "shots/overview.svg" });
  comment("A compare card shows before, and after.");
  await card.compare({ before: "shots/before.svg", after: "shots/after.svg", title: "Six steps, or one button" });
  comment("An image card frames a picture, in a browser or a phone.");
  await card.image("shots/phone.svg", { title: "On your phone too", frame: "phone", caption: "Deploy from anywhere" });

  comment("And an outro closes it, with where to go next.");
  await card.outro({ title: "Story cards", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "Script API"] });
});
