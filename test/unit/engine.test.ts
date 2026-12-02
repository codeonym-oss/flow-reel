import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { type Engine, detectEngine, ensureImage, imageFor, sourceCheckoutWarning } from "../../src/host/engine.ts";

describe("imageFor", () => {
  it("tags each image with the package version (GH-112 decision 004)", () => {
    expect(imageFor("0.1.0", "composer")).toBe("ghcr.io/codeonym-oss/flow-reel:0.1.0");
    expect(imageFor("0.1.0", "voice")).toBe("ghcr.io/codeonym-oss/flow-reel-voice:0.1.0");
  });
});

describe("detectEngine", () => {
  const probe = (answers: Record<string, { status: number; stdout?: string }>) =>
    (cmd: string, args: string[]) => ({ stdout: "", ...(answers[`${cmd} ${args[0]}`] ?? { status: 1 }) });

  it("uses the first engine whose daemon answers", () => {
    expect(detectEngine(probe({ "docker --version": { status: 0, stdout: "Docker version 28" }, "docker info": { status: 0 } }), "linux"))
      .toEqual({ command: "docker", kind: "docker", desktop: false });
  });

  it("skips an installed engine that isn't running when another one answers", () => {
    expect(detectEngine(probe({ "docker --version": { status: 0 }, "podman --version": { status: 0 }, "podman info": { status: 0 } }), "linux"))
      .toEqual({ command: "podman", kind: "podman", desktop: false });
  });

  it("treats a podman-docker `docker` command as Podman, for its user namespace", () => {
    expect(detectEngine(probe({ "docker --version": { status: 0, stdout: "podman version 5.6.0" }, "docker info": { status: 0 } }), "linux"))
      .toEqual({ command: "docker", kind: "podman", desktop: false });
  });

  it("knows Docker Desktop, on macOS and Windows and inside Linux", () => {
    const answering = { "docker --version": { status: 0 }, "docker info": { status: 0, stdout: "Docker Desktop" } };
    expect(detectEngine(probe(answering), "linux").desktop).toBe(true);
    expect(detectEngine(probe({ ...answering, "docker info": { status: 0, stdout: "Ubuntu 24.04" } }), "darwin").desktop).toBe(true);
  });

  it("says the engine isn't running rather than failing later", () => {
    expect(() => detectEngine(probe({ "docker --version": { status: 0 } }))).toThrow(/docker is installed but not responding/);
    expect(() => detectEngine(probe({}))).toThrow(/neither was found on PATH/);
  });
});

describe("sourceCheckoutWarning", () => {
  it("warns only in a git checkout with composer sources, with the command that builds the image", () => {
    const image = "ghcr.io/codeonym-oss/flow-reel:0.1.1";
    expect(sourceCheckoutWarning(resolve("."), image, "composer")).toMatch(/source checkout.*0\.1\.1.*npm run build && docker build -t \S+ -f docker\/Dockerfile \.$/s);
    const voice = "ghcr.io/codeonym-oss/flow-reel-voice:0.1.1";
    expect(sourceCheckoutWarning(resolve("."), voice, "voice")).toContain(`docker build -t ${voice} -f docker/voice/Dockerfile docker/voice`);
    expect(sourceCheckoutWarning(mkdtempSync(join(tmpdir(), "flow-reel-installed-")), image, "composer")).toBeUndefined();
  });
});

describe("ensureImage", () => {
  // The studio's server runs in the same process: a pull or a build mustn't stop it answering (GH-147).
  it.skipIf(process.platform === "win32")("lets the process go on while the image is pulled", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fr-engine-"));
    const engine = join(dir, "engine");
    writeFileSync(engine, '#!/bin/sh\nsleep 0.6\n[ "$1" = pull ]\n');
    chmodSync(engine, 0o755);
    let ticks = 0;
    const timer = setInterval(() => ticks++, 50);
    try {
      const said: string[] = [];
      expect(await ensureImage({ command: engine, kind: "docker", desktop: false } as unknown as Engine, "9.9.9", "composer", (m) => said.push(m)))
        .toBe("ghcr.io/codeonym-oss/flow-reel:9.9.9");
      expect(ticks).toBeGreaterThan(10);
    } finally { clearInterval(timer); }
  });
});
