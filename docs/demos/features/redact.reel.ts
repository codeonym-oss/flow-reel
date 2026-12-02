// Docs demo: redact. What it is, the code, then the feature in action in Beacon's settings.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#settings" }, async ({ page, comment, card }) => {
  // Covered before the first frame, so nothing private shows even on the title cards' backdrop.
  await page.getByTestId("account-email").redact();
  await page.getByTestId("api-token").redact({ style: "blur" });

  comment("Real apps show real data: emails, tokens, passwords. Redact keeps them out of your reels.");
  await card.intro({ kicker: "flow-reel", title: "Redact", subtitle: "Keep private data out of every frame" });

  await card.chapter({ title: "How it works" });
  comment("Call redact on any locator. By default the element is covered in solid black, from the very first frame.");
  await card.code({
    code: 'await page.getByTestId("account-email").redact();',
    language: "ts",
    title: "Cover it",
    kicker: "settings.reel.ts",
  });

  comment("Pass style blur to soften it instead. Viewers still see that something is there, but never what.");
  await card.code({
    code: 'await page.getByTestId("api-token").redact({ style: "blur" });',
    language: "ts",
    title: "Or blur it",
    kicker: "settings.reel.ts",
  });

  comment("Password fields need nothing at all. Whatever you type shows only as a mask.");
  await card.code({
    code: 'await page.getByLabel("New password").fill("secret"); // shown as dots',
    language: "ts",
    title: "Passwords are masked on their own",
    kicker: "settings.reel.ts",
  });

  await card.chapter({ title: "In action" });
  await page.getByText("Team, 12 seats").comment("Here is the settings page. The email is covered, and the token is blurred.").hover();
  await page.getByLabel("New password").comment("Typing a password shows only the mask, never the letters.").fill("correct horse battery staple");
  await page.getByRole("button", { name: "Save password" }).comment("Save it, and the reel moves on.").click();
  await page.getByRole("status").filter({ hasText: "saved" }).waitFor();

  comment("Redact once at the top of a script, and every take stays safe to share.");
  await card.outro({ title: "Redact", url: "docs.codeonym.work/projects/flow-reel", links: ["locator.redact()", "style: blur"] });
});
