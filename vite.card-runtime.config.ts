// The card runtime (GH-244 decision 002): what built-in card pages draw with, bundled ahead of time into dist/cards/,
// which the card origin serves under /fr/runtime/. Nothing in it loads from the network.
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist/cards", emptyOutDir: true, target: "es2023", minify: true,
    lib: { entry: { code: "card-runtime/code.ts", diagram: "card-runtime/diagram.ts" }, formats: ["es"] },
    rollupOptions: { output: { entryFileNames: "[name].js", chunkFileNames: "chunks/[name]-[hash].js" } },
  },
});
