import { satteri } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";
import { modulePreloads } from "./scripts/module-preloads.ts";

export default defineConfig({
  site: "https://nebela.dev",
  output: "static",
  integrations: [modulePreloads()],
  // Only generated images opt in. Pages and feeds are always rendered.
  experimental: { incrementalBuild: true },
  // Full document navigation and Safari snapshots need the styles on first paint.
  build: { concurrency: 3, inlineStylesheets: "always" },
  markdown: {
    syntaxHighlight: false,
    processor: satteri({ features: { smartPunctuation: false } }),
  },
});
