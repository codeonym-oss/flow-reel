import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const output = resolve(process.argv[2] ?? "release");
mkdirSync(output, { recursive: true });
const packed = JSON.parse(execFileSync("npm", ["pack", "--json", "--pack-destination", output], { encoding: "utf8" }));
const [pack] = Array.isArray(packed) ? packed : Object.values(packed) as any[];
const file = join(output, pack.filename);
const paths: string[] = pack.files.map((f: { path: string }) => f.path);
assert(paths.every(p => /^(dist\/|docker\/|package.json$|README.md$|LICENSE$)/.test(p)), "unexpected published file");
// The card runtime and the checks are the image's alone (GH-290): they go in the cards artifact, not the package.
assert(!paths.some(p => /^dist\/(cards|checks)\//.test(p)), "the card bundles must not be in the package");
for (const required of ["dist/cli.js", "dist/index.js", "dist/index.d.ts", "dist/web/index.html", "docker/Dockerfile", "docker/voice/Dockerfile", "docker/voice/server.py", "docker/voice/assets.json", "docker/sfx/LICENSE.txt"]) {
  assert(paths.includes(required), `package missing ${required}`);
}
const consumer = mkdtempSync(join(tmpdir(), "flow-reel-package-"));
try {
  execFileSync("npm", ["install", "--ignore-scripts", "--no-audit", "--no-fund", "--prefix", consumer, file], { stdio: "inherit" });
  const root = join(consumer, "node_modules/flow-reel");
  const manifest = JSON.parse(readFileSync(join(root, "docker/sfx/manifest.json"), "utf8"));
  for (const asset of Object.values(manifest.files) as { file: string; sha256: string }[]) {
    assert.equal(createHash("sha256").update(readFileSync(join(root, "docker/sfx", asset.file))).digest("hex"), asset.sha256);
  }
  const api = await import(pathToFileURL(join(root, "dist/index.js")).href);
  assert.equal(typeof api.script, "function");
  assert.equal(api.Sounds.feedback.SUCCESS, "success");
  // The chained words' types reach scripts through Playwright's Locator.
  assert.match(readFileSync(join(root, "dist/index.d.ts"), "utf8"), /declare module "playwright-core"/);
  const cli = spawnSync(join(consumer, "node_modules/.bin/flow-reel"), [], { encoding: "utf8" });
  assert.equal(cli.status, 2);
  assert.match(cli.stderr, /usage: flow-reel/);
} finally { rmSync(consumer, { recursive: true, force: true }); }
// The image's build context is the package plus this: the card runtime and the checks (GH-290).
const cards = pack.filename.replace(/\.tgz$/, "-cards.tgz");
for (const required of ["dist/cards/code.js", "dist/cards/diagram.js", "dist/cards/formula.js", "dist/checks/diagram.js", "dist/checks/formula.js"]) {
  assert(existsSync(required), `cards artifact missing ${required}`);
}
execFileSync("tar", ["--sort=name", "--owner=0", "--group=0", "--numeric-owner", "--mtime=@0", "-czf", join(output, cards), "dist/cards", "dist/checks"]);
const commit = execFileSync("git", ["rev-parse", "HEAD"], { encoding: "utf8" }).trim();
const hash = (path: string) => createHash("sha256").update(readFileSync(path)).digest("hex");
const sha256 = hash(file);
writeFileSync(join(output, "package.json"), JSON.stringify({ file: pack.filename, version: pack.version, integrity: pack.integrity, sha256, commit,
  cards: { file: cards, sha256: hash(join(output, cards)) } }, null, 2) + "\n");
console.log(JSON.stringify({ file, version: pack.version, integrity: pack.integrity, sha256, commit }));
