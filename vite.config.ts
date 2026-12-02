// The studio's web app (GH-109 decision 001, GH-134 decision 001): built ahead of time into dist/web/, which the package
// ships and `flow-reel studio` serves.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig, type Plugin } from "vite";

/** Every `.d.ts` under `dir`, keyed by `at` plus its path from `dir`. */
function declarations(dir: string, at: string, files: Record<string, string> = {}): Record<string, string> {
  const walk = (folder: string) => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      if (statSync(path).isDirectory()) walk(path);
      else if (name.endsWith(".d.ts") || name === "package.json") files[`${at}/${relative(dir, path).replaceAll("\\", "/")}`] = readFileSync(path, "utf8");
    }
  };
  walk(dir);
  return files;
}

/**
 * The types the script editor's language service reads (GH-259, GH-257 decision 003): flow-reel's public types as the
 * build just wrote them, Playwright's, Node's and TypeScript's own library, as a module only its worker loads.
 */
function scriptTypes(): Plugin {
  const id = "virtual:script-types";
  return {
    name: "script-types",
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(loading) {
      if (loading !== `\0${id}`) return;
      const files: Record<string, string> = {
        "/node_modules/flow-reel/package.json": JSON.stringify({ name: "flow-reel", type: "module", types: "./dist/index.d.ts" }),
      };
      for (const [path, text] of Object.entries(declarations("dist", "/node_modules/flow-reel/dist"))) if (!path.endsWith("package.json")) files[path] = text;
      for (const name of ["playwright", "playwright-core"]) {
        files[`/node_modules/${name}/package.json`] = JSON.stringify({ name, types: "./index.d.ts" });
        files[`/node_modules/${name}/index.d.ts`] = readFileSync(`node_modules/${name}/index.d.ts`, "utf8");
      }
      declarations("node_modules/playwright-core/types", "/node_modules/playwright-core/types", files);
      declarations("node_modules/@types/node", "/node_modules/@types/node", files);
      for (const name of readdirSync("node_modules/typescript-6/lib")) {
        if (/^lib\.(d|es\d+.*|esnext.*|dom.*|decorators.*)\.d\.ts$/.test(name) || name === "lib.d.ts") {
          files[`/lib/${name}`] = readFileSync(`node_modules/typescript-6/lib/${name}`, "utf8");
        }
      }
      return `export default ${JSON.stringify(files)};`;
    },
  };
}

export default defineConfig({
  root: "web",
  base: "/",
  oxc: { jsx: { runtime: "automatic", importSource: "react" } },
  resolve: { alias: { "@": resolve("web/src") } },
  plugins: [tailwindcss(), scriptTypes()],
  worker: { format: "es", plugins: () => [scriptTypes()] },
  build: { outDir: "../dist/web", emptyOutDir: true, assetsInlineLimit: 0, target: "es2023" },
});
