// @ts-check
import { defineConfig } from "astro/config";
import cloudflare from "@astrojs/cloudflare";

export default defineConfig({
  site: "https://nebela.dev",
  adapter: cloudflare({ imageService: "compile" }),
  // Keep the text layout available on the first paint, including direct section links.
  build: { inlineStylesheets: "always" },
  markdown: {
    syntaxHighlight: false,
    smartypants: false,
  },
});
