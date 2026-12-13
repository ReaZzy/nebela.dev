// These exercise the generated files directly. The study has no test server.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { chromium, firefox, webkit } from "playwright-core";

const engine = process.env.BROWSER || "chromium";
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");
let browser;
before(async () => {
  browser = await { chromium, firefox, webkit }[engine].launch();
});
after(async () => {
  await browser?.close();
});

async function open(t, route, width, options = {}) {
  const page = await browser.newPage({
    viewport: { width, height: width < 600 ? 844 : 900 },
    reducedMotion: "reduce",
    colorScheme: "dark",
    ...options,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, [], "Uncaught errors on " + route);
  });
  page.setDefaultTimeout(5000);
  await page.goto(new URL("../dist/" + route, import.meta.url).href);
  if (options.javaScriptEnabled !== false) await page.evaluate(() => document.fonts.ready);
  return page;
}
const focused = (page) => page.evaluate(() => document.activeElement.id);
const theme = (page) => page.getAttribute("html", "data-theme");
const toggle = (page) => page.locator(".theme-toggle:visible");
const frames = (page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
  );

async function audit(page) {
  await frames(page);
  if (!(await page.evaluate(() => Boolean(window.axe)))) await page.addScriptTag({ path: axe });
  const failures = await page.evaluate(async () => {
    const { violations } = await window.axe.run(document, {
      runOnly: {
        type: "tag",
        values: [
          "wcag2a",
          "wcag2aa",
          "wcag2aaa",
          "wcag21a",
          "wcag21aa",
          "wcag22aa",
          "best-practice",
        ],
      },
    });
    return violations.map(({ id, nodes }) => [id, nodes.map((node) => node.target)]);
  });
  assert.deepEqual(failures, [], page.url() + " " + (await theme(page)));
  assert.equal(await page.getByRole("main").count(), 1);
  assert.equal(await page.getByRole("heading", { level: 1 }).count(), 1);
  assert.ok(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
}

for (const width of [390, 1440]) {
  for (const route of [
    "index.html",
    "index.html#about",
    "index.html#photos",
    "index.html#essay",
    "article.html",
    "essay.html",
  ]) {
    test(route + " · " + width + "px · both themes", async (t) => {
      const page = await open(t, route, width);
      const button = toggle(page);
      assert.equal(await button.count(), 1);
      const colors = new Set();
      for (const [current, next] of [
        ["dark", "light"],
        ["light", "dark"],
      ]) {
        assert.equal(await theme(page), current);
        assert.equal(await button.getAttribute("aria-label"), "Switch to " + next + " theme");
        colors.add(await page.getByRole("main").evaluate((el) => getComputedStyle(el).color));
        await audit(page);
        await button.press("Enter");
        assert.ok(await button.evaluate((el) => el === document.activeElement));
      }
      assert.equal(colors.size, 2);
      assert.equal(await theme(page), "dark");
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
    });
  }
}

test("System theme tracks changes until a reader chooses, across pages and reloads", async (t) => {
  const page = await open(t, "index.html", 390);
  await page.emulateMedia({ colorScheme: "light" });
  await page.waitForSelector('html[data-theme="light"]');
  await toggle(page).click();
  await page.locator(".headline").press("Enter");
  await page.waitForSelector("#edition:visible");
  assert.equal(await focused(page), "essay-heading");
  assert.equal(await theme(page), "dark");
  await page.emulateMedia({ colorScheme: "dark" });
  await page.emulateMedia({ colorScheme: "light" });
  await frames(page);
  assert.equal(await theme(page), "dark");
  await page.keyboard.press("Escape");
  assert.ok(await page.locator(".headline").evaluate((a) => a === document.activeElement));
  for (const selector of ["#profileLink", "#take", "#take"]) {
    await page.locator(selector).click();
    assert.equal(await theme(page), "dark");
    assert.ok(await page.locator("#draft:not(.light)").count());
  }
  await page.reload();
  const stored = await page.evaluate(() => {
    try {
      return localStorage.getItem("nebela/theme");
    } catch {
      return null;
    }
  });
  // Some browsers isolate file: storage or disallow it entirely.
  assert.equal(await theme(page), stored || "light");
  if (engine === "chromium") assert.equal(stored, "dark");
});

test("The mobile chapter dialog restores focus, and heading and note links use real fragments", async (t) => {
  const page = await open(t, "index.html#essay", 390);
  const trail = page.locator(".mobile-trail");
  await trail.press("Enter");
  await audit(page);
  await page.keyboard.press("Escape");
  assert.ok(
    await trail.evaluate(
      (el) => el === document.activeElement && el.getAttribute("aria-expanded") === "false"
    )
  );
  await trail.press("Space");
  await page.locator('.chapter-sheet a[href="#coming-back"]').press("Enter");
  await page.waitForURL(/#coming-back$/);
  await frames(page);
  assert.equal(await focused(page), "coming-back");
  assert.ok((await page.locator("#coming-back").boundingBox()).y >= 44);
  await page.locator("#ref-1").press("Enter");
  await page.waitForURL(/#note-1$/);
  await page.locator("#note-1 a").press("Enter");
  await page.waitForURL(/#ref-1$/);
  assert.equal(await focused(page), "ref-1");
});

test("Browser Back restores the reading position before a chapter jump", async (t) => {
  const page = await open(t, "index.html", 1440);
  await page.locator(".headline").press("Enter");
  await page.evaluate(() => window.scrollTo(0, 936));
  await frames(page);
  await page.locator('.outline a[href="#coming-back"]').press("Enter");
  await page.waitForURL(/#coming-back$/);
  await frames(page);
  assert.ok(await page.evaluate(() => scrollY > 2000));
  await page.goBack();
  await page.waitForURL(/#essay$/);
  await frames(page);
  assert.equal(await page.evaluate(() => scrollY), 936);
});

test("Opening a copied chapter address activates the reader and Escape returns to writing", async (t) => {
  const page = await open(t, "index.html#coming-back", 390);
  await frames(page);
  assert.equal(await page.getAttribute("#space", "data-page"), "essay");
  const { y } = await page.locator("#coming-back:target").boundingBox();
  assert.ok(y >= 44 && y < 150, "Chapter below the sticky progress control, at " + y);
  await page.keyboard.press("Escape");
  assert.ok(await page.locator("#writing").isVisible());
  assert.ok(await page.locator(".headline").evaluate((a) => a === document.activeElement));
  await page.goBack();
  await page.waitForSelector("#edition:visible");
  assert.equal(await page.getAttribute("#space", "data-page"), "essay");
  assert.ok((await page.locator("#coming-back").boundingBox()).y < 150);
});

test("Character shortcuts are scoped, the close-up has an exit, and printing returns focus", async (t) => {
  const page = await open(t, "index.html", 320, { viewport: { width: 320, height: 568 } });
  const vista = page.locator(".vista");
  await page.locator(".headline").press("4");
  assert.equal(await page.getAttribute("#draft", "data-kind"), "travel");
  await vista.press("a");
  assert.ok(await page.locator("#draft.paused").count());
  await vista.press("c");
  await audit(page);
  await page.locator("#exitStudio").click();
  await vista.press("4");
  assert.match(await page.textContent("#sceneStatus"), /^Code\./);
  assert.match(await vista.getAttribute("aria-label"), /^Code\./);
  assert.ok((await page.textContent("#landscapeDescription")).length > 20);
  await vista.press("i");
  assert.equal(await focused(page), "phrase");
  await audit(page);
  await page.locator("#phrase").fill("A line in the hills");
  await page.keyboard.press("Enter");
  assert.ok(await vista.evaluate((el) => document.activeElement === el));
  await audit(page);
  await page.locator("#undoInk").press("Enter");
  assert.ok(await page.locator("#undoInk").isHidden());
});

test("No scripts are required for following the essay or getting a book", async (t) => {
  const page = await open(t, "index.html", 320, { javaScriptEnabled: false });
  assert.equal(await toggle(page).count(), 0);
  assert.ok(await page.locator("#essay-heading").isVisible());
  assert.ok((await page.locator("#essay-heading").boundingBox()).y < 170);
  assert.ok(await page.locator(".manual").isVisible());
  const paper = () =>
    page.locator("#edition").evaluate((el) => getComputedStyle(el).backgroundColor);
  const dark = await paper();
  await page.emulateMedia({ colorScheme: "light" });
  assert.notEqual(await paper(), dark);
  await page.locator(".outline > summary").first().click();
  assert.equal(await page.locator("a[download]:visible").count(), 2);
  await page.locator('.outline a[href="#coming-back"]').click();
  await page.waitForURL(/#coming-back$/);
  assert.ok(await page.locator("#coming-back:target").isVisible());
});

test("Changing series or stepping quickly leaves one correctly labelled and decoded print", async (t) => {
  const page = await open(t, "index.html#photos", 390, { reducedMotion: "no-preference" });
  const image = page.locator("#galleryPhoto");
  await page.waitForFunction(() => document.getElementById("galleryPhoto").naturalWidth);
  const title = await page.locator("#albumName").textContent();
  await page.locator("#nextFrame").focus();
  for (const key of ["ArrowRight", "ArrowRight", "ArrowLeft", "ArrowRight"])
    await page.keyboard.press(key);
  await page.waitForFunction(() => {
    const photo = document.getElementById("galleryPhoto");
    return photo.complete && photo.naturalWidth && !document.querySelector(".leaving-print");
  });
  assert.equal(await page.locator("#frameNumber").textContent(), "03 / 08");
  assert.ok(await image.isVisible());
  assert.equal(await page.locator("#photoFrame img").count(), 1);
  assert.ok(
    (await page.locator("#photoIndex button").nth(2).getAttribute("aria-pressed")) === "true"
  );
  const alt = await image.getAttribute("alt");
  assert.ok(alt && (await page.locator("#spoken").textContent()).includes(alt));
  await page.locator(".nextEnd").press("Enter");
  await page.waitForFunction(() => !document.querySelector(".leaving-print"));
  assert.equal(await focused(page), "albumPicker");
  assert.notEqual(await page.locator("#albumName").textContent(), title);
  assert.ok(await image.isVisible());
  assert.ok(
    await image.evaluate(
      (img) => img.naturalWidth > 0 && img.src === document.getElementById("savePhoto").href
    )
  );
});

test("Tab order starts with a skip link and narrow layouts reflow under custom text spacing", async (t) => {
  const page = await open(t, "index.html", 320);
  const tab = engine === "webkit" ? "Alt+Tab" : "Tab";
  await page.keyboard.press(tab);
  assert.ok(await page.locator(".skip-main").evaluate((a) => document.activeElement === a));
  await page.keyboard.press("Enter");
  assert.equal(await focused(page), "writingTitle");
  await page.keyboard.press(tab);
  await page.keyboard.press("Enter");
  await page.locator("#edition:visible").waitFor();
  await page.addStyleTag({
    content: `
    * { letter-spacing: .12em !important; word-spacing: .16em !important; line-height: 1.5 !important; }
    p { margin-bottom: 2em !important; }`,
  });
  await frames(page);
  assert.ok(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
  assert.ok(
    await page
      .locator(".prose p, .prose pre")
      .evaluateAll((els) => els.every((el) => el.scrollWidth <= el.clientWidth + 1))
  );
});

test("Reader remains usable with blocked storage and an OS motion change", async (t) => {
  const page = await open(t, "article.html", 390);
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Unavailable", "SecurityError");
      },
    });
  });
  await page.reload();
  await toggle(page).click();
  assert.equal(await theme(page), "light");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.locator(".mobile-trail").click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await frames(page);
  await page.keyboard.press("Escape");
  await page.locator(".chapter-sheet").waitFor({ state: "hidden" });
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
});

test("Landscape phones keep place names intact, and enlarged text leaves actions reachable", async (t) => {
  const page = await open(t, "index.html#photos", 812, { viewport: { width: 812, height: 375 } });
  const country = page.locator("#photoIndex button").nth(1);
  assert.equal(
    await country.evaluate((el) => {
      const range = document.createRange();
      range.selectNodeContents(el.lastChild);
      return range.getClientRects().length;
    }),
    1
  );
  await page.goto(new URL("../dist/article.html", import.meta.url).href);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addStyleTag({ content: "html {font-size:200% !important}" });
  await frames(page);
  for (const selector of [
    '.outline a[href="#coming-back"]',
    ".downloads a[download]",
    ".copy-md",
  ]) {
    const control = page.locator(selector).first();
    await control.focus();
    await frames(page);
    assert.ok(
      await control.evaluate((el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return el.contains(document.elementFromPoint(x + width / 2, y + height / 2));
      }),
      selector + " is reachable"
    );
  }
  assert.ok(await page.evaluate(() => document.scrollingElement.scrollWidth <= innerWidth + 1));
});

test("Manual pause stops the landscape and carries through to the reader", async (t) => {
  const page = await open(t, "index.html", 390, { reducedMotion: "no-preference" });
  await page.locator("#halt").press("Enter");
  await frames(page);
  assert.equal(await page.locator("#halt").getAttribute("aria-label"), "Play motion");
  await page.locator(".headline").press("Enter");
  await page.waitForSelector("#edition[data-still]:visible");
  await toggle(page).press("Enter");
  await frames(page);
  assert.equal(await theme(page), "light");
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await page.keyboard.press("Escape");
  assert.ok(await page.locator("#draft.paused").count());
  await page.locator("#halt").press("Enter");
  assert.equal(await page.locator("#halt").getAttribute("aria-label"), "Pause motion");
});
