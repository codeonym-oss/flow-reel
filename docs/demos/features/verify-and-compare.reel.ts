// Docs demo: what a reel is, verify and compare.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/" }, async ({ page, comment, card }) => {
  comment("A reel is more than a video. It's a folder, with everything the video was made from.");
  await card.intro({ kicker: "flow-reel", title: "Verify and compare", subtitle: "Trust a reel, and see what changed" });

  await card.chapter({ title: "How it works" });
  comment("The video, captions, a transcript with every step's timing, each voice clip, and a manifest with their hashes.");
  await card.terminal({ label: "zsh", title: "Inside a reel", lines: [
    { command: "ls reels/out/settings.reel" },
    { output: "audio/  captions.srt  captions.vtt  events.json  focus.json\nmanifest.json  transcript.json  video.mp4" },
  ] });

  comment("Verify checks every file against the manifest, so you know nothing was changed by hand.");
  await card.terminal({ label: "zsh", title: "Verify", lines: [
    { command: "npx flow-reel verify reels/out/settings.reel" },
    { output: "Reel matches its manifest (14 files)." },
  ] });

  comment("Compare lists what differs between two reels: the voice, each step's audio, and when each step starts.");
  await card.terminal({ label: "zsh", title: "Compare", lines: [
    { command: "npx flow-reel compare old.reel new.reel" },
    { output: "voice.adapter differs\nvoice.voice differs\nsteps[1].startMs differs by 1007 ms (maximum 150 ms)" },
  ] });

  await card.chapter({ title: "In action" });
  await page.getByRole("region", { name: "Requests per day" }).comment("Run them in continuous integration, and a reel that drifts fails the build.").hover();

  comment("A failed compose never replaces the reel you had.");
  await card.outro({ title: "Verify and compare", url: "docs.codeonym.work/projects/flow-reel", links: ["Reels", "Check reels in CI"] });
});
