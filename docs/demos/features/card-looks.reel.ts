// Docs demo: every card's options. Four themes, seven transitions, and a fixed length.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ comment, card }) => {
  comment("Every card takes the same four options: a theme, how it comes in, how it goes out, and how long it shows.");
  await card.intro({ kicker: "flow-reel", title: "Themes and transitions", subtitle: "One look, or many" });

  await card.chapter({ title: "How it works" });
  comment("Set them on one card, or for the whole workspace in your brand.");
  await card.code({ language: "ts", title: "Card options", kicker: "launch.reel.ts", highlight: "3-4", code: [
    "await card.chapter({",
    '  title: "Paper",',
    '  theme: "paper",',
    '  enter: "iris", exit: "wipe", ms: 4000,',
    "});",
  ].join("\n") });

  await card.chapter({ title: "In action" });
  comment("Ink is dark, and the default.");
  await card.feature({ title: "Ink", points: ["Dark", "The default"], theme: "ink", enter: "fade" });
  comment("Paper is light.");
  await card.feature({ title: "Paper", points: ["Light", "For bright docs"], theme: "paper", enter: "slide" });
  comment("Ocean is teal.");
  await card.feature({ title: "Ocean", points: ["Teal", "Calm"], theme: "ocean", enter: "wipe" });
  comment("And ember is warm.");
  await card.feature({ title: "Ember", points: ["Warm", "Bold"], theme: "ember", enter: "zoom", exit: "iris" });
  comment("Seven transitions: fade, slide, wipe, zoom, blur, iris, and cut.");
  await card.steps({ title: "Transitions", steps: ["fade", "slide", "wipe", "zoom", "blur", "iris"], reveal: "none", enter: "blur", exit: "cut" });

  comment("A card shows for three seconds, or until its comment ends, unless you set ms.");
  await card.outro({ title: "Themes and transitions", url: "docs.codeonym.work/projects/flow-reel", links: ["Cards", "Brand"] });
});
