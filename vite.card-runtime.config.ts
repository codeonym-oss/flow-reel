// The card runtime (GH-244 decision 002): what built-in card pages draw with, bundled ahead of time into dist/cards/,
// which the card origin serves under /fr/runtime/. Nothing in it loads from the network.
import { defineConfig, type Plugin } from "vite";

/** KaTeX's stylesheet with its WOFF2 fonts only: Chromium reads WOFF2, so the WOFF and TTF copies would ship unread. */
const woff2Only: Plugin = {
  name: "katex-woff2-only",
  enforce: "pre",
  transform(code, id) {
    if (!/katex(\.min)?\.css$/.test(id)) return undefined;
    return code.replace(/,\s*url\([^)]*\.(woff|ttf)\)\s*format\("(woff|truetype)"\)/g, "");
  },
};

export default defineConfig({
  plugins: [woff2Only],
  build: {
    outDir: "dist/cards", emptyOutDir: true, target: "es2023", minify: true,
    // KaTeX's stylesheet, with its fonts inlined, is formula.css.
    lib: { entry: { code: "card-runtime/code.ts", diagram: "card-runtime/diagram.ts", formula: "card-runtime/formula.ts" }, formats: ["es"],
      cssFileName: "formula" },
    rollupOptions: { output: { entryFileNames: "[name].js", chunkFileNames: "chunks/[name]-[hash].js", assetFileNames: "[name][extname]" } },
  },
});
