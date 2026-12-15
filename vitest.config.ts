import { defineConfig } from "vitest/config";

// Only the rendered oracles need dist/ and a browser. Keep the source oracles
// independent so mutation runs always exercise the instrumented modules.
const rendered = "tests/browser.oracle.test.ts";
export default defineConfig(({ mode }) => ({
  resolve: { tsconfigPaths: true },
  test:
    mode === "chromium" || mode === "webkit"
      ? { include: [rendered] }
      : { include: ["tests/**/*.oracle.test.ts"], exclude: [rendered] },
}));
