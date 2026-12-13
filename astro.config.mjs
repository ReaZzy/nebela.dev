// @ts-check
import { satteri } from "@astrojs/markdown-satteri";
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://nebela.dev",
  output: "static",
  // Only generated images opt in. Pages and feeds are always rendered.
  experimental: { incrementalBuild: true },
  build: { concurrency: 3 },
  markdown: {
    syntaxHighlight: false,
    processor: satteri({ features: { smartPunctuation: false } }),
  },
});
