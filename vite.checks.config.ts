// The checks (GH-247 decision 002, GH-265): Mermaid's parser and KaTeX, bundled for Node into dist/checks/, so the
// image needs neither package. DOMPurify is stubbed out: it needs a DOM, and parsing doesn't use it.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { alias: { dompurify: fileURLToPath(new URL("card-runtime/no-dompurify.ts", import.meta.url)) } },
  ssr: { noExternal: true },
  build: {
    ssr: true, outDir: "dist/checks", emptyOutDir: true, target: "node22", minify: true,
    rollupOptions: {
      input: { diagram: "card-runtime/diagram-check.ts", formula: "card-runtime/formula-check.ts" },
      output: { entryFileNames: "[name].js", chunkFileNames: "chunks/[name]-[hash].js", format: "es" },
    },
  },
});
