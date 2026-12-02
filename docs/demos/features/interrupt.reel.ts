// Docs demo: interrupt. The run holds for a person, the reel leaves the wait out; until, input, timeout, autoResolve.
// Compose it from the studio, or with the studio open on its run: someone clicks Approve in the live picture and types
// a password.
import { script } from "flow-reel";

export default script({ url: "http://localhost:4173/#settings" }, async ({ page, comment, card, interrupt }) => {
  await page.getByTestId("account-email").redact();
  await page.getByTestId("api-token").redact({ style: "blur" });

  comment("Some steps only a person can do: a second factor, a one-time code, an approval. Interrupt asks for them.");
  await card.intro({ kicker: "flow-reel", title: "Interrupt", subtitle: "Hand over to a person, then carry on" });

  await card.chapter({ title: "How it works" });
  comment("Interrupt holds the run with a message in the studio. It goes on when the until element appears.");
  await card.code({ language: "ts", title: "Until something appears", kicker: "connect.reel.ts", code:
    'await interrupt("Approve the sign-in", {\n  until: page.getByText("Connected"),\n});' });

  comment("Ask for a value with input. A secret is typed unseen, goes to the script, and is never written down.");
  await card.code({ language: "ts", title: "Ask for a value", kicker: "connect.reel.ts", code:
    'const code = await interrupt("Type the code sent to your phone", {\n  input: "secret",\n});\nawait page.getByLabel("Code").fill(code);' });

  comment("With a timeout and auto resolve, it goes on by itself with its default, which suits runs nobody watches.");
  await card.code({ language: "ts", title: "Go on by itself", kicker: "connect.reel.ts", code:
    'const plan = await interrupt("Which plan?", {\n  input: "text", default: "Team",\n  timeout: 10_000, autoResolve: true,\n});' });

  comment("Recording stops while it waits, so the reel never shows the wait, or what the person did.");
  await card.steps({ title: "While it waits", steps: ["The run holds", "A person acts in the studio", "The recording goes on"] });

  await card.chapter({ title: "In action" });
  await page.getByRole("button", { name: "Connect GitHub" }).comment("Connecting GitHub needs someone to approve it.").click();
  await interrupt("Click Approve in the app's picture", { until: page.getByText("Connected", { exact: true }) });
  await page.getByText("Connected", { exact: true }).comment("A person approved it in the studio. The wait is cut.").hover();

  const password = await interrupt("Type a new password for the reel to use", { input: "secret" });
  await page.getByLabel("New password").comment("A password typed by that person is masked, like any other.").fill(password);
  await interrupt("Nothing to do: this one goes on by itself in 3 seconds", { timeout: 3000, autoResolve: true });
  await page.getByRole("button", { name: "Save password" }).comment("Then the script carries on by itself.").click();

  comment("Started with unattended, as in CI, an auto resolve interrupt goes on at once, and any other fails its step.");
  await card.outro({ title: "Interrupt", url: "docs.codeonym.work/projects/flow-reel", links: ["interrupt()", "--unattended", "Hold a run"] });
});
