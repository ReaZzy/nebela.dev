// @ts-check
import { defineConfig } from "astro/config";

export default defineConfig({
  site: "https://nebela.dev",
  output: "static",
  markdown: {
    syntaxHighlight: false,
    smartypants: false,
  },
});
