// Compare local builds under the same CPU slowdown. Keep these timing samples
// outside the test suite. Host load affects them, unlike the byte budgets.
import { chromium } from "playwright-core";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const target = process.argv[2]
  ? pathToFileURL(resolve(process.argv[2]))
  : new URL("../dist/index.html", import.meta.url);

async function measure(page) {
  const session = await page.context().newCDPSession(page);
  await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await session.send("Emulation.setHardwareConcurrencyOverride", { hardwareConcurrency: 4 });
  await page.addInitScript(() => {
    const tasks = [];
    const observer = new PerformanceObserver((batch) => {
      for (const task of batch.getEntries()) tasks.push(Math.round(task.duration));
    });
    observer.observe({ type: "longtask", buffered: true });
    let landscape;
    function frame() {
      if (document.querySelector("#slope canvas")) landscape = Math.round(performance.now());
      else requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
    window.measurePhone = () => ({
      landscape,
      longest: Math.max(0, ...tasks),
      over50: tasks.reduce((sum, ms) => sum + Math.max(0, ms - 50), 0),
    });
  });
  await page.goto(target.href);

  // Keep the pauses identical across runs, so the character and weather
  // have time to move between inputs and the page transitions can finish.
  async function press(selector, dwell) {
    if (selector === "Escape") await page.keyboard.press(selector);
    else await page.evaluate((s) => document.querySelector(s).click(), selector);
    await page.waitForTimeout(dwell);
  }
  await page.waitForTimeout(3350);
  await press(".sign", 610);
  await press("#afterShot", 1100);
  await press("#afterShot", 1100);
  await press('a[data-route="all-writing"]', 1300);
  await press("#all-writing h2 a", 700);
  await press("Escape", 590);
  await press("Escape", 520);
  await press("#take", 670);
  await press("#nextFrame", 430);
  await press("#take", 690);
  await press("#tone", 850);
  const metrics = await page.evaluate(() => window.measurePhone());
  if (!metrics.landscape) throw new Error("The first landscape never rendered.");
  return metrics;
}

const browser = await chromium.launch();
try {
  const runs = [];
  for (let i = 0; i < 3; i++) {
    const page = await browser.newPage({
      viewport: { width: 390, height: 844 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      locale: "en-US",
      colorScheme: "light",
      reducedMotion: "no-preference",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error));
    const result = await measure(page);
    if (errors.length) throw new AggregateError(errors, "Page errors during measurement");
    runs.push(result);
    console.log("Run", i + 1, "(ms)", result);
    await page.close();
  }
  const median = (key) => runs.map((r) => r[key]).sort((a, b) => a - b)[1];
  console.log("Median (ms)", {
    landscape: median("landscape"),
    longest: median("longest"),
    over50: median("over50"),
  });
} finally {
  await browser.close();
}
