import { existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import type { Browser, Page } from "playwright-core";

export const root = resolve("dist");
export const host = "https://nebela.dev";
export const post = "/blog/fe-sdet-fe-here-is-why/";

// Use the published paths and actual build output without starting a server.
export async function serveBuild(page: Page) {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    if (url.href === host + "/api/read" && route.request().method() === "POST")
      return route.fulfill({ status: 204 });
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

// macOS WebKit can reserve plain Tab for text controls. Test the browser's
// full keyboard traversal without changing the user's system preferences.
export async function fullTabKey(browser: Browser) {
  if (process.platform !== "darwin" || browser.browserType().name() !== "webkit") return "Tab";
  const probe = await browser.newPage();
  try {
    await probe.setContent('<input><a href="#link">Link</a>');
    await probe.locator("input").focus();
    await probe.keyboard.press("Tab");
    return (await probe.locator("a:focus").count()) ? "Tab" : "Alt+Tab";
  } finally {
    await probe.close();
  }
}
