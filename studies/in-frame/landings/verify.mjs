// Run against the local comparison build. The main study is never rebuilt here.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, webkit } from "playwright-core";
import sharp from "sharp";
import { title } from "../edition/story.mjs";
import { places } from "../places.mjs";

const root = new URL("../dist/landings/", import.meta.url);
const designs = JSON.parse(readFileSync(new URL("designs.json", root)));
const requested = process.argv.slice(2);
const checks = requested.length ? designs.filter(({ id }) => requested.includes(id)) : designs;
if (!checks.length) throw Error("No matching designs");
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
const engine = process.env.BROWSER === "webkit" ? webkit : chromium;
const launch = process.env.CHROME_PATH
  ? { executablePath: process.env.CHROME_PATH }
  : { channel: "chrome" };
const browser = await engine.launch(engine === webkit ? {} : launch);
const errors = [];
const sizes = [
  [1280, 800],
  [390, 844],
  [844, 390],
  [320, 568],
];
const audit = process.env.AUDIT !== "0";

async function open(route) {
  const page = await browser.newPage({
    colorScheme: "light",
    reducedMotion: "reduce",
    viewport: { width: sizes[0][0], height: sizes[0][1] },
  });
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => errors.push([route, error.message]));
  await page.goto(new URL(route, root).href);
  await page.waitForSelector("#draft[data-place=cottage] #slope canvas");
  return page;
}

async function settle(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    );
  });
}

// Compare both the geometry and the pixels below the original photo controls.
// Hide their drop shadow in the reference without changing its layout.
async function ridge(page, width, height) {
  if (page.viewportSize().width !== width || page.viewportSize().height !== height) {
    // Resizing starts a new print in the background. The old canvas
    // stretches to fit the viewport until the new one replaces it.
    const previous = await page.locator("#slope canvas").elementHandle();
    await page.setViewportSize({ width, height });
    await previous.waitForElementState("hidden");
    await previous.dispose();
  }
  await settle(page);
  const boxes = await page.evaluate(() => {
    const rect = (selector) => {
      const { x, y, width, height } = document.querySelector(selector).getBoundingClientRect();
      return [x, y, width, height];
    };
    return [".leaf > footer", ".leaf > footer .prints", "#passer", "#slope canvas", ".vista"].map(
      rect
    );
  });
  const y = Math.ceil(boxes[0][1] + boxes[0][3]);
  const screenshot = await page.screenshot({ clip: { x: 0, y, width, height: height - y } });
  const pixels = await sharp(screenshot).removeAlpha().raw().toBuffer();
  return { boxes, pixels };
}

async function inspect(page, id) {
  await settle(page);
  const result = await page.evaluate(() => {
    const writing = document.getElementById("writing");
    const scroll = document.getElementById("scroll");
    const bottom = writing.getBoundingClientRect().bottom;
    const visible = (el) =>
      el.getClientRects().length && getComputedStyle(el).visibility === "visible";
    const nodes = [...writing.querySelectorAll("a, button, time, p, input")].filter(visible);
    const outside = nodes.filter((el) => {
      const r = el.getBoundingClientRect();
      return r.left < -1 || r.right > innerWidth + 1 || r.bottom > bottom + 1 || r.top < -1;
    });
    return {
      titles: [...writing.querySelectorAll("h1 .headline")].map((el) => el.textContent),
      overflow: scroll.scrollWidth > innerWidth + 1 || scroll.scrollHeight > innerHeight + 1,
      outside: outside.map((el) => el.outerHTML.slice(0, 100)),
      unwanted:
        /\bchapters?\b/i.test(writing.innerText) ||
        nodes.some((el) =>
          /\b(Hand|NText|serif)\b(?!-)/.test(
            getComputedStyle(el).fontFamily.replaceAll("sans-serif", "")
          )
        ),
      broken: [...writing.querySelectorAll("img")].filter((el) => visible(el) && !el.naturalWidth)
        .length,
    };
  });
  assert.deepEqual(
    result,
    { titles: [title], overflow: false, outside: [], unwanted: false, broken: 0 },
    id
  );
}

async function accessibility(page, id) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axe });
  const failures = await page.evaluate(async () => {
    const result = await window.axe.run(document.querySelector("#writing"));
    return result.violations.map(({ id, nodes }) => [
      id,
      nodes.map((n) => [n.target, n.failureSummary]),
    ]);
  });
  if (failures.length) errors.push([id, failures]);
}

// Exercise the standalone layout through the real photo controller. The
// selected thumbnail must remain a small, unfiltered copy of the active scene.
async function checkRail() {
  const page = await open("n5.html");
  const row = (n) => page.locator(`#writing [data-pick="${n}"]`);
  const selected = async (n) => {
    const { id, name } = places[n];
    await page.waitForSelector(
      `#draft[data-place="${id}"] #writing [data-pick="${n}"][aria-pressed=true]`
    );
    await settle(page);
    const result = await page.evaluate(() => {
      const current = document.querySelector("#draft").dataset.place;
      const rail = document.querySelector(".n5-roll");
      const photo = rail.querySelector("img[data-current-photo]");
      const style = getComputedStyle(photo);
      return {
        caption: document.querySelector(".n5-place [data-place-name]").textContent,
        originals: rail.querySelectorAll("img[data-frame]").length,
        selected: rail.querySelectorAll("[aria-pressed=true]").length,
        tabStops: [...rail.querySelectorAll("button")]
          .filter((el) => el.tabIndex === 0)
          .map((el) => el.dataset.pick),
        same: photo.src === document.getElementById("p" + current).src,
        visible: style.visibility === "visible" && style.filter === "none" && style.opacity === "1",
        small: photo.getBoundingClientRect().width <= 76.1,
        compact:
          document.querySelector(".n5-body").getBoundingClientRect().left -
            rail.getBoundingClientRect().right <=
            (innerWidth <= 390 ? 20 : 45) &&
          [...rail.querySelectorAll(".n5-no")].every(
            (el) => el.offsetHeight <= Math.ceil(parseFloat(getComputedStyle(el).lineHeight))
          ) &&
          rail.querySelector("button").getBoundingClientRect().height >= 44,
        decorations:
          !!document.querySelector(".n5-px,.n5-reticle,.n5-roll svg") ||
          [...document.querySelectorAll(".n5-head,.n5-roll,.n5-links")].some(
            (el) => getComputedStyle(el).borderWidth !== "0px"
          ),
      };
    });
    assert.deepEqual(
      result,
      {
        caption: name,
        originals: places.length,
        selected: 1,
        tabStops: [String(n)],
        same: true,
        visible: true,
        small: true,
        compact: true,
        decorations: false,
      },
      "N5 photo " + id
    );
  };
  await selected(0);
  for (let i = 1; i < places.length; i++) {
    await row(i).click();
    await selected(i);
  }
  await row(7).press("Home");
  await selected(0);
  await row(0).press("ArrowDown");
  await selected(1);
  await row(1).press("Enter");
  await page.waitForSelector("#photoFrame img");
  assert.ok(
    await page.evaluate(
      () => document.querySelector("#photoFrame img").src === document.getElementById("psaxer").src
    ),
    "N5 opened the wrong photograph"
  );
  await page.keyboard.press("Escape");
  await page.waitForSelector('#space[data-page="writing"]');
  await selected(1);
  assert.ok(await row(1).evaluate((el) => el === document.activeElement), "N5 lost keyboard focus");
  await page.setViewportSize({ width: 390, height: 844 });
  await settle(page);
  const from = await row(1).boundingBox(),
    to = await row(6).boundingBox();
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 12 });
  await page.mouse.up();
  await selected(6);
  await page.close();
}

try {
  assert.deepEqual(
    ["astra", "neon"].map((group) => designs.filter((d) => d.group === group).length),
    [5, 5]
  );
  assert.ok(designs.filter((d) => d.references).length >= 2);
  if (checks.some(({ id }) => id === "n5")) await checkRail();
  const original = await open("original.html");
  await original.addStyleTag({
    content: ".leaf > footer,.leaf > footer *{visibility:hidden!important}",
  });
  const reference = [];
  for (const size of sizes) reference.push(await ridge(original, ...size));
  await original.close();
  for (const { id, name } of checks) {
    const page = await open("study.html?design=" + id);
    for (const [j, size] of sizes.entries()) {
      const context = id + " " + size.join("×");
      const { boxes, pixels } = await ridge(page, ...size);
      assert.deepEqual(boxes, reference[j].boxes, "Moved landscape in " + context);
      if (!pixels.equals(reference[j].pixels))
        errors.push([context, "Pixels below the controls changed"]);
      await inspect(page, context);
      if (j < 2 && audit) {
        for (const tone of ["light", "dark"]) {
          await settle(page);
          await accessibility(page, context + " " + tone);
          const previous = await page.locator("#slope canvas").elementHandle();
          await page.click("#writing .theme-toggle");
          const next = tone === "light" ? "dark" : "light";
          await page.waitForSelector(`html[data-theme="${next}"]`);
          await previous.waitForElementState("hidden");
          await previous.dispose();
        }
      }
    }
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.click('#writing [data-pick="1"]');
    await page.waitForSelector("#draft[data-place=saxer]");
    await page.locator('#writing [data-pick="1"]').press("ArrowRight");
    await page.waitForSelector("#draft[data-place=steam]");
    await page.locator('#writing [data-pick="2"]').press("ArrowRight");
    await page.waitForSelector("#draft[data-place=evening]");
    await settle(page);
    const walker = await page.evaluate(() => {
      const r = document.getElementById("passer").getBoundingClientRect();
      return !!document
        .elementFromPoint(r.x + r.width / 2, r.y + r.height * 0.42)
        ?.closest(".vista");
    });
    assert.ok(walker, "Landscape controls blocked by " + id);
    for (const [source, destination] of [
      [".headline", "#edition"],
      ["[data-route=all-writing]", "#all-writing"],
    ]) {
      await page.click("#writing " + source);
      await page.waitForSelector(destination + ":not([hidden])");
      assert.doesNotMatch(await page.innerText(destination), /\bchapters?\b/i);
      await page.keyboard.press("Escape");
      await page.waitForSelector('#space[data-page="writing"]:not([hidden])');
    }
    await page.close();
    console.log(id, name);
  }
  if (errors.length) {
    console.error(JSON.stringify(errors, null, 2));
    throw new Error(errors.length + " failed checks");
  }
  console.log(engine.name(), checks.length * sizes.length, "matching landscape comparisons");
} finally {
  await browser.close();
}
