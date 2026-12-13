// Run snapshots against the files readers actually open. No server or network is needed.
// Keep the optional audit tools out of the study's install. See reader-checks.md.
import { createRequire } from "node:module";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const tools = createRequire(resolve(process.env.LIGHTHOUSE_DEPS || ".", "package.json"));
const { snapshot } = await import(pathToFileURL(tools.resolve("lighthouse")));
const { default: puppeteer } = await import(pathToFileURL(tools.resolve("puppeteer-core")));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  headless: true,
  pipe: true,
  args: ["--disable-background-networking"],
});
const routes = [
  "index.html",
  "index.html#about",
  "index.html#photos",
  "index.html#all-writing",
  "blog.html",
  "index.html#essay",
  "article.html",
  "essay.html",
];
const sizes = [
  [1440, 900],
  [390, 844],
];
const errors = [];
let passed = 0,
  count = 0;
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => errors.push(page.url() + " " + e.message));
  for (const [width, height] of sizes) {
    for (const theme of ["light", "dark"]) {
      for (const route of routes) {
        const name = [route, width + "×" + height, theme].join(" · ");
        await page.goto("about:blank");
        await page.setViewport({ width, height });
        await page.emulateMediaFeatures([{ name: "prefers-color-scheme", value: theme }]);
        await page.goto(new URL("../dist/" + route, import.meta.url).href);
        await page.evaluate(() => document.fonts.ready);
        // Wait for the finite opening, leaving the landscape in normal motion.
        await new Promise((resolve) => setTimeout(resolve, 920));
        const active = await page.evaluate(() => {
          const article = document.getElementById("edition");
          return [
            document.querySelector("#all-writing:not([hidden])")
              ? "all-writing"
              : article.hidden
                ? document.getElementById("space").dataset.page
                : "essay",
            document.documentElement.dataset.theme,
          ].join(" ");
        });
        const expected =
          route === "blog.html"
            ? "all-writing"
            : route.startsWith("index")
              ? route.split("#")[1] || "writing"
              : "essay";
        if (active !== expected + " " + theme) throw Error(name + " opened as " + active);
        const { lhr } = await snapshot(page, {
          flags: {
            onlyCategories: ["accessibility"],
            logLevel: "error",
            locale: "en-US",
            output: "json",
          },
        });
        if (!count) console.log("Lighthouse", lhr.lighthouseVersion, await browser.version());
        const score = lhr.categories.accessibility.score;
        const failures = Object.values(lhr.audits).filter((a) => a.score === 0 || a.errorMessage);
        console.log(name, score === null ? "no score" : (score * 100).toFixed(0) + "/100");
        count++;
        if (score === 1 && !failures.length) passed++;
        for (const audit of failures) {
          const selectors = (audit.details?.items || []).map((item) => item.node?.selector);
          errors.push(
            [name, audit.id, audit.errorMessage, ...selectors].filter(Boolean).join(" · ")
          );
        }
      }
    }
  }
} finally {
  await browser.close();
}
console.log(passed + "/" + count + " accessibility snapshots scored 100/100.");
if (errors.length || passed !== count) {
  for (const error of errors) console.error(error);
  process.exitCode = 1;
}
