// The diagram check (GH-247 decision 002): Mermaid's parser, bundled for Node into dist/checks/, so the image needs
// no Mermaid package. DOMPurify is stubbed out: it needs a DOM, and parsing doesn't use it.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  resolve: { alias: { dompurify: fileURLToPath(new URL("card-runtime/no-dompurify.ts", import.meta.url)) } },
  ssr: { noExternal: true },
  build: {
    ssr: "card-runtime/diagram-check.ts", outDir: "dist/checks", emptyOutDir: true, target: "node22", minify: true,
    rollupOptions: { output: { entryFileNames: "diagram.js", chunkFileNames: "chunks/[name]-[hash].js", format: "es" } },
  },
});
