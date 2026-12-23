// Films what the script's browser shows: Chromium sends a picture each time it draws one, up to 60 a second, with the
// moment it drew it. A window the app opens covers the page until it closes, as it would on a screen.
import type { BrowserContext, CDPSession, Page } from "playwright";
import type { Filming } from "../../composer/ports.ts";

const QUALITY = 92;

export async function filmContext(context: BrowserContext, first: Page, [width, height]: [number, number],
  shot: (jpeg: Buffer, at: number) => void): Promise<Filming> {
  const open: { page: Page; cdp: CDPSession }[] = [];
  const top = () => open.at(-1);
  const start = (cdp: CDPSession) => cdp.send("Page.startScreencast", { format: "jpeg", quality: QUALITY, maxWidth: width, maxHeight: height, everyNthFrame: 1 });
  const add = async (page: Page) => {
    const cdp = await context.newCDPSession(page);
    const entry = { page, cdp };
    cdp.on("Page.screencastFrame", ({ data, sessionId, metadata }) => {
      cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); // a page that closed needs no answer
      if (top() === entry) shot(Buffer.from(data, "base64"), metadata.timestamp ? metadata.timestamp * 1000 - performance.timeOrigin : performance.now());
    });
    await top()?.cdp.send("Page.stopScreencast");
    open.push(entry);
    page.once("close", () => {
      const last = top() === entry;
      open.splice(open.indexOf(entry), 1);
      if (last && top()) start(top()!.cdp).catch(() => {});
    });
    await start(cdp);
  };
  const opened = (page: Page) => { add(page).catch((error: Error) => { if (!page.isClosed()) console.warn(`flow-reel: a window the app opened isn't filmed: ${error.message}`); }); };
  await add(first);
  context.on("page", opened);
  return {
    async still() {
      const { data } = await top()!.cdp.send("Page.captureScreenshot", { format: "jpeg", quality: QUALITY, optimizeForSpeed: true });
      return Buffer.from(data, "base64");
    },
    async stop() {
      context.off("page", opened);
      await top()?.cdp.send("Page.stopScreencast").catch(() => {});
    },
  };
}
