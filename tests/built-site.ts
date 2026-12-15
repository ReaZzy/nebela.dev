import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { Page } from "playwright-core";

export const root = resolve("dist");
export const host = "https://nebela.dev";
export const post = "/blog/fe-sdet-fe-here-is-why/";

// Use the published paths and actual build output without starting a server.
export async function serveBuild(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    // WebKit exposes its internal createImageBitmap(blob) reads as requests.
    if (url.protocol === "blob:" && url.origin === host) return route.continue();
    const path = decodeURIComponent(url.pathname);
    const file = resolve(root, "." + path + (path.endsWith("/") ? "index.html" : ""));
    if (url.origin !== host || !file.startsWith(root + sep) || !existsSync(file)) {
      errors.push("Unknown resource " + url);
      return route.abort();
    }
    return route.fulfill({ path: file });
  });
  return errors;
}

// Allow font loading, ResizeObserver delivery and the batched layout to finish.
export async function settleType(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise<void>((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(() => done())))
    );
  });
}
