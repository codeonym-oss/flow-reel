import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { prepareImage } from "../e2e/image.ts";

const version = JSON.parse(readFileSync("package.json", "utf8")).version;
const digest = (letter: string, repository = "flow-reel") => `ghcr.io/codeonym-oss/${repository}@sha256:${letter.repeat(64)}`;
let log: string;
const commands = () => readFileSync(log, "utf8");

beforeEach(() => {
  const dir = mkdtempSync(join(tmpdir(), "flow-reel-image-"));
  log = join(dir, "commands");
  writeFileSync(log, "");
  writeFileSync(join(dir, "docker"), '#!/bin/sh\nprintf "%s\\n" "$*" >> "$IMAGE_TEST_LOG"\n[ "$IMAGE_TEST_FAIL" != "$1" ]\n', { mode: 0o755 });
  vi.stubEnv("PATH", `${dir}:${process.env.PATH}`);
  vi.stubEnv("IMAGE_TEST_LOG", log);
  vi.stubEnv("FLOW_REEL_TEST_IMAGE", "");
  vi.stubEnv("FLOW_REEL_TEST_IMAGE_VOICE", "");
});
afterEach(() => vi.unstubAllEnvs());

it.each([["composer", "FLOW_REEL_TEST_IMAGE", "flow-reel"], ["voice", "FLOW_REEL_TEST_IMAGE_VOICE", "flow-reel-voice"]] as const)(
  "uses a pulled %s candidate without building, and never falls back when it is unavailable", (target, variable, repository) => {
    vi.stubEnv(variable, digest("a", repository));
    expect(prepareImage(target)).toBe(`ghcr.io/codeonym-oss/${repository}:${version}`);
    expect(commands()).toContain(`pull ${digest("a", repository)}`);
    expect(commands()).toContain(`tag ${digest("a", repository)} ghcr.io/codeonym-oss/${repository}:${version}\n`);
    vi.stubEnv("IMAGE_TEST_FAIL", "pull");
    expect(() => prepareImage(target)).toThrow();
    expect(commands()).not.toContain("build");
  });

it("refuses to build one image beside a supplied one", () => {
  vi.stubEnv("FLOW_REEL_TEST_IMAGE", digest("a"));
  expect(() => prepareImage("voice")).toThrow("FLOW_REEL_TEST_IMAGE_VOICE must name the voice image");
  vi.stubEnv("FLOW_REEL_TEST_IMAGE", "");
  vi.stubEnv("FLOW_REEL_TEST_IMAGE_VOICE", digest("b", "flow-reel-voice"));
  expect(() => prepareImage("composer")).toThrow("FLOW_REEL_TEST_IMAGE must name the composer image");
  expect(commands()).toBe("");
});

it("builds the image when none is supplied", () => {
  prepareImage("composer");
  prepareImage("voice");
  expect(commands()).toBe(`build -q -t ghcr.io/codeonym-oss/flow-reel:${version} -f docker/Dockerfile .\n` +
    `build -q -t ghcr.io/codeonym-oss/flow-reel-voice:${version} -f docker/voice/Dockerfile docker/voice\n`);
});
