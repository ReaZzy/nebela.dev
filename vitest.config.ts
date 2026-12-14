import { defineConfig } from "vitest/config";

// The static site and Playwright suites use node:test against a production build.
export default defineConfig({ test: { include: ["tests/**/*.oracle.test.ts"] } });
