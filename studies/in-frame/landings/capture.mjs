import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";
import sharp from "sharp";

const folder = fileURLToPath(new URL("../dist/landings/", import.meta.url));
const dest = join(folder, "previews");
mkdirSync(dest, { recursive: true });
const all = JSON.parse(readFileSync(join(folder, "designs.json"), "utf8"));
const requested = process.argv.slice(2);
const designs = requested.length ? all.filter(({ id }) => requested.includes(id)) : all;
if (!designs.length) throw Error("No matching designs");
const chrome = await chromium.launch(
  process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }
);
const errors = [];

async function capture(size, colorScheme) {
  const desktop = size === "desktop";
  const viewport = desktop ? { width: 1280, height: 800 } : { width: 390, height: 844 };
  const page = await chrome.newPage({
    viewport,
    colorScheme,
    deviceScaleFactor: desktop ? 1 : 2,
    hasTouch: !desktop,
    reducedMotion: "reduce",
  });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => errors.push([page.url(), error.message]));
  try {
    for (const { id, scene = "cottage" } of designs) {
      const file = pathToFileURL(join(folder, "study.html"));
      file.searchParams.set("design", id);
      file.searchParams.set("scene", scene);
      await page.goto(file.href);
      await page.waitForSelector(`#draft[data-place="${scene}"] #slope canvas`);
      await page.evaluate(async () => {
        await Promise.all([
          document.fonts.ready,
          ...[...document.querySelectorAll(".leaf img[src]")]
            .filter((e) => e.getClientRects().length)
            .map((e) => e.decode()),
        ]);
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const props = await page.evaluate(() => ({
        choice: document.documentElement.dataset.design,
        theme: document.documentElement.dataset.theme,
        foot: document.querySelector(".leaf > footer").getBoundingClientRect().top.toFixed(2),
        lead: document.querySelector(".mast").getBoundingClientRect().top.toFixed(2),
        scroll: document.querySelector("#scroll").scrollHeight - innerHeight,
      }));
      if (props.choice !== id || props.theme !== colorScheme)
        throw Error("Wrong design or theme for " + id);
      console.log(
        [
          id,
          size,
          colorScheme,
          "top",
          props.lead,
          "footer",
          props.foot,
          "scroll",
          props.scroll,
        ].join(" ")
      );
      const screenshot = await page.screenshot();
      await sharp(screenshot)
        .webp({ quality: 92, smartSubsample: true })
        .toFile(join(dest, [id, size, colorScheme].join("-") + ".webp"));
    }
  } finally {
    await page.close();
  }
}
try {
  for (const size of ["desktop", "mobile"])
    await Promise.all(["light", "dark"].map((mode) => capture(size, mode)));
} finally {
  await chrome.close();
}
if (errors.length) throw Error(JSON.stringify(errors));
