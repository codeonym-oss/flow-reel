import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { newProfile } from "../../src/adapters/playwright/browser.ts";

it("starts the browser with password saving off, so no Save password? bubble covers a reel after a sign-in", () => {
  const preferences = JSON.parse(readFileSync(join(newProfile(), "Default", "Preferences"), "utf8"));
  expect(preferences.credentials_enable_service).toBe(false);
  expect(preferences.profile.password_manager_enabled).toBe(false);
});
