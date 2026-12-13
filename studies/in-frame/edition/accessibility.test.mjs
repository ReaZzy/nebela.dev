// These exercise the generated files directly. The study has no test server.
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { readFile, stat } from "node:fs/promises";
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
    "index.html#all-writing",
    "blog.html",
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
        // Include all copies, even those shown only after a scroll or a costume change.
        const faces = await page
          .locator('.figure .nod [fill="#141817"]')
          .evaluateAll((nodes) =>
            nodes.map((node) => [getComputedStyle(node).fill, getComputedStyle(node).stroke])
          );
        assert.ok(faces.length, route);
        for (const [fill, stroke] of faces) {
          if (current === "light") {
            assert.equal(fill, "rgb(244, 244, 233)");
            assert.equal(stroke, "rgb(24, 41, 31)");
          } else {
            assert.equal(fill, "rgb(20, 24, 23)");
          }
        }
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
  assert.ok(await page.locator("#edition .manual").isVisible());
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

test("A photo deep link opens the chosen negative and keeps its row in view", async (t) => {
  const page = await open(t, "index.html?scene=glacier#photos", 1144, {
    viewport: { width: 1144, height: 525 },
  });
  const image = page.locator("#galleryPhoto");
  assert.equal(await image.getAttribute("data-photo"), "glacier");
  assert.equal(await page.textContent("#frameNumber"), "08 / 08");
  const inView = () =>
    page.locator("#photoIndex [aria-pressed=true]").evaluate((el) => {
      const row = el.getBoundingClientRect();
      const list = el.parentElement.getBoundingClientRect();
      return row.top >= list.top - 1 && row.bottom <= list.bottom + 1;
    });
  assert.ok(await inView());
  const last = await page.locator("#photoIndex button").last().elementHandle();
  await page.keyboard.press("Escape");
  await page.locator("#take").press("Enter");
  assert.ok(
    await last.evaluate((el) => el.isConnected && el.getAttribute("aria-pressed") === "true")
  );
  assert.ok(await inView());
  await page.keyboard.press("Escape");
  await page.locator(".n5-row[aria-pressed=true]").press("Home");
  await page.waitForSelector('.n5-row[data-pick="0"][aria-pressed=true]');
  await page.locator("#take").press("Enter");
  assert.equal(await image.getAttribute("data-photo"), "cottage");
  assert.ok(await inView());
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

test("All writing keeps chapters inside the essay and restores focus on Back and Escape", async (t) => {
  const page = await open(t, "index.html", 320, { viewport: { width: 320, height: 568 } });
  const list = page.locator('#writing ~ footer a[data-route="all-writing"]');
  await list.press("Enter");
  await page.waitForURL(/#all-writing$/);
  assert.equal(await focused(page), "archive-title");
  const entry = page.locator("#all-writing h2 a");
  assert.equal(
    await page.locator('#all-writing main a[href*="#"], #all-writing main nav').count(),
    0
  );
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
  await entry.press("Enter");
  await page.waitForURL(/#essay$/);
  assert.equal(await focused(page), "essay-heading");
  assert.ok(await page.locator('#edition a[href="#coming-back"]').count());
  await page.goBack();
  await frames(page);
  assert.ok(await entry.evaluate((el) => el === document.activeElement));
  assert.ok((await entry.boundingBox()).y < 568);
  await entry.press("Enter");
  await page.keyboard.press("Escape");
  assert.ok(await entry.evaluate((el) => el === document.activeElement));
  await page.keyboard.press("Escape");
  assert.ok(await list.evaluate((el) => el === document.activeElement));
});

test("The archive keeps the article and downloads available without JavaScript", async (t) => {
  const page = await open(t, "blog.html", 390, { javaScriptEnabled: false });
  assert.equal(await toggle(page).count(), 0);
  assert.equal(await page.locator(".formats a[download]:visible").count(), 2);
  const manual = page.locator(".formats .manual");
  await manual.locator("summary").press("Enter");
  assert.ok(await manual.locator("textarea").isVisible());
  assert.equal(
    await manual.locator("textarea").inputValue(),
    await readFile(new URL("../dist/article.md", import.meta.url), "utf8")
  );
  await page.locator('a[href="article.html"]').press("Enter");
  await page.waitForURL(/article.html$/);
  assert.ok(await page.locator("article #coming-back").isVisible());
});

for (const route of ["blog.html", "index.html#all-writing", "portable.html#all-writing"]) {
  test(route + " offers the exact EPUB and PDF with a copy-only Markdown action", async (t) => {
    const page = await open(t, route, 1144);
    const formats = page.locator("#all-writing .formats");
    assert.equal(await page.locator('a[download$=".md"],a[href$=".md"]').count(), 0);
    assert.equal(await formats.locator("a[download]").count(), 2);
    const copy = formats.getByRole("button", { name: "Copy Markdown" });
    const md = await readFile(new URL("../dist/article.md", import.meta.url), "utf8");
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async (text) => {
            window.received = text;
          },
        },
      })
    );
    const box = await copy.boundingBox();
    await copy.press("Enter");
    assert.equal(await page.evaluate(() => window.received), md);
    assert.equal(await formats.locator(".copy-md").textContent(), "Copied");
    assert.deepEqual(await formats.locator(".copy-md").boundingBox(), box);
    for (const file of ["essay.epub", "essay.pdf"]) {
      const ext = file.slice(file.lastIndexOf("."));
      const [download] = await Promise.all([
        page.waitForEvent("download"),
        page.locator('#all-writing .formats a[download$="' + ext + '"]').press("Enter"),
      ]);
      const expected = await readFile(new URL("../dist/" + file, import.meta.url));
      assert.ok((await readFile(await download.path())).equals(expected), file);
    }
    assert.ok(await page.locator("#all-writing").isVisible());
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw new Error("Permission denied");
      };
      document.execCommand = () => false;
    });
    await formats.locator(".copy-md").press("Enter");
    const source = formats.locator("textarea");
    assert.ok(await source.isVisible());
    assert.equal(await source.inputValue(), md);
    assert.ok(
      await source.evaluate(
        (el) =>
          document.activeElement === el && !el.selectionStart && el.selectionEnd === el.value.length
      )
    );
  });
}

test("The archive animates the typist and respects manual pause and reduced motion", async (t) => {
  const page = await open(t, "index.html#all-writing", 1100, { reducedMotion: "no-preference" });
  const face = page.locator("#all-writing .typist .nod");
  const pose = () => face.getAttribute("transform");
  const key = page.locator("#all-writing .stop-typing");
  await page.waitForSelector("#all-writing .impression canvas");
  const first = await pose();
  await page.waitForFunction(
    (p) => document.querySelector("#all-writing .typist .nod").getAttribute("transform") !== p,
    first
  );
  await key.press("Enter");
  assert.equal(await key.getAttribute("aria-label"), "Play motion");
  const stopped = await pose();
  await page.waitForTimeout(150);
  assert.equal(await pose(), stopped);
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#halt").getAttribute("aria-label"), "Play motion");
  await page.locator('a[data-route="all-writing"]').press("Enter");
  assert.equal(await key.getAttribute("aria-label"), "Play motion");
  await key.press("Enter");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForSelector("#all-writing .stop-typing", { state: "hidden" });
  await page.locator("#all-writing h2 a").focus();
  await frames(page);
  assert.equal(await page.evaluate(() => document.getAnimations().length), 0);
});

test("The About CV link downloads the supplied PDF without leaving the page", async (t) => {
  const page = await open(t, "index.html#about", 390);
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator("#contacts a[download]").press("Enter"),
  ]);
  assert.equal(download.suggestedFilename(), "maksym-nebela-cv.pdf");
  assert.ok(
    (await readFile(await download.path())).equals(
      await readFile(new URL("../exports/maksym-nebela-cv.pdf", import.meta.url))
    )
  );
  assert.ok(await page.locator("#about").isVisible());
});

test("Photo changes keep both arrows, the frame number and the total stationary", async (t) => {
  const page = await open(t, "index.html#photos", 1144, { reducedMotion: "no-preference" });
  await page.waitForFunction(() => document.getElementById("galleryPhoto").naturalWidth);
  for (const [width, height] of [
    [1144, 865],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await frames(page);
    const positions = await page.evaluate(async () => {
      const controls = document.querySelectorAll(
        ".photoStep button, #frameNumber, #frameNumber span"
      );
      const sample = () =>
        [...controls]
          .flatMap((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return [x, y, width, height];
          })
          .join(",");
      const samples = new Set([sample()]);
      for (let i = 0; i < 3; i++) {
        document.getElementById("nextFrame").click();
        for (let j = 0; j < 5; j++) {
          await new Promise((resolve) => requestAnimationFrame(resolve));
          samples.add(sample());
        }
      }
      return samples.size;
    });
    assert.equal(positions, 1);
  }
});

test("Only overflowing frame edges fade, keeping the endpoints and keyboard focus clear", async (t) => {
  const page = await open(t, "index.html#photos", 1144);
  await page.locator("#albumPicker").selectOption({ label: "Coast and city" });
  const strip = page.locator("#photoIndex");
  await strip.locator("button").last().waitFor();
  const edges = async (position) => {
    await strip.evaluate((el, value) => {
      el.scrollTop = value * (el.scrollHeight - el.clientHeight);
    }, position);
    await frames(page);
    return strip.evaluate((el) =>
      ["--fade-top", "--fade-bottom"].map((key) => parseFloat(el.style.getPropertyValue(key)) > 0)
    );
  };
  assert.deepEqual(await edges(0), [false, true]);
  assert.deepEqual(await edges(0.5), [true, true]);
  assert.deepEqual(await edges(1), [true, false]);
  await page.setViewportSize({ width: 390, height: 844 });
  await frames(page);
  assert.equal(await strip.evaluate((el) => getComputedStyle(el).maskImage), "none");
});

test("N5 keeps the rail stable while hovering, turning and opening the original", async (t) => {
  const page = await open(t, "index.html", 1144, { reducedMotion: "no-preference" });
  await page.waitForSelector("#draft[data-place]:not([data-boot]) .n5-row");
  const rail = page.getByRole("toolbar", { name: "Choose a landscape" });
  const buttons = rail.getByRole("button");
  assert.equal(await buttons.count(), 8);
  const button = buttons.nth(1);
  const print = button.locator("img");
  const bounds = await button.boundingBox();
  const original = await print.boundingBox();
  await button.hover();
  const style = await print.evaluate((el) => {
    const css = getComputedStyle(el);
    return [css.transitionProperty, css.transitionDuration];
  });
  assert.match(style[0], /scale/);
  assert.ok(parseFloat(style[1]) > 0);
  await page.waitForTimeout(280);
  assert.deepEqual(await button.boundingBox(), bounds);
  assert.ok((await print.boundingBox()).width > original.width);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await frames(page);
  assert.equal(await print.evaluate((el) => el.getAnimations().length), 0);
  assert.equal(await print.evaluate((el) => getComputedStyle(el).transitionDuration), "0s");
  for (const [key, index] of [
    ["ArrowDown", 1],
    ["End", 7],
    ["Home", 0],
  ]) {
    await rail.locator("[aria-pressed=true]").press(key);
    await page.waitForFunction((i) => {
      const row = document.activeElement;
      return row.dataset.pick === String(i) && row.getAttribute("aria-pressed") === "true";
    }, index);
    assert.deepEqual(await button.boundingBox(), bounds);
    assert.equal(await rail.locator('[tabindex="0"]').count(), 1);
  }
  await buttons.first().press("Enter");
  await page.waitForSelector("#galleryPhoto:visible");
  assert.equal(await page.getAttribute("#galleryPhoto", "data-photo"), "cottage");
  await page.keyboard.press("Escape");
  assert.equal(await page.evaluate(() => document.activeElement.dataset.pick), "0");
  await buttons.first().press("Enter");
  await page.locator("#nextFrame").press("Enter");
  await page.keyboard.press("Escape");
  assert.ok(await buttons.nth(1).evaluate((b) => b === document.activeElement && b.tabIndex === 0));
  assert.equal(await buttons.nth(1).getAttribute("aria-pressed"), "true");
});

test("The compact N5 rail follows both columns by keyboard and drag", async (t) => {
  const page = await open(t, "index.html", 844, { viewport: { width: 844, height: 390 } });
  const active = page.locator(".n5-row[aria-pressed=true]");
  await active.press("ArrowRight");
  await page.waitForSelector(".n5-row[data-pick='4'][aria-pressed=true]:focus");
  await active.press("ArrowUp");
  await page.waitForSelector(".n5-row[data-pick='3'][aria-pressed=true]:focus");
  const frame = page.locator(".n5-row");
  const a = await frame.nth(4).boundingBox(),
    b = await frame.nth(6).boundingBox();
  assert.ok(a.x > (await frame.first().boundingBox()).x);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 6 });
  await page.mouse.up();
  await page.waitForSelector(".n5-row[data-pick='6'][aria-pressed=true]");
  assert.equal(await page.locator("#shot").textContent(), "Irish hills");
});

test("The first paragraph clears the moving headline at every step", async (t) => {
  const page = await open(t, "index.html", 1144, { reducedMotion: "no-preference" });
  await page.waitForSelector("#draft:not([data-boot])[data-place]");
  for (const [w, h] of [
    [1144, 865],
    [390, 844],
    [1440, 900],
  ]) {
    await page.setViewportSize({ width: w, height: h });
    await frames(page);
    const gaps = await page.evaluate(() => {
      document.querySelector(".headline").click();
      const moves = document.getAnimations().filter((m) => m.id === "page-turn");
      const heading = document.querySelector("#essay-heading"),
        next = document.querySelector(".prose p");
      const gaps = [];
      for (let ms = 0; ms <= 224; ms += 16) {
        for (const m of moves) {
          m.pause();
          m.currentTime = ms;
        }
        gaps.push(next.getBoundingClientRect().top - heading.getBoundingClientRect().bottom);
      }
      document.querySelector("#edition .by").click();
      return { gaps, count: moves.length };
    });
    assert.ok(gaps.count > 0);
    assert.ok(Math.min(...gaps.gaps) > 0, "Title covered text at " + w);
    await page.waitForFunction(() => !document.getAnimations().some((a) => a.id === "page-turn"));
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.locator(".headline").press("Enter");
  assert.equal(
    await page.evaluate(() => document.getAnimations().filter((a) => a.id === "page-turn").length),
    0
  );
});

test("Interrupted navigation returns the original print and leaves one focusable page", async (t) => {
  const page = await open(t, "index.html", 390, { reducedMotion: "no-preference" });
  await page.waitForSelector("#draft:not([data-boot]) #slope canvas");
  await page.evaluate(async () => {
    const click = (selector) => document.querySelector(selector).click();
    const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
    const canvas = document.querySelector("#slope canvas");
    click(".n5-all");
    await frame();
    click("#all-writing h2 a");
    await frame();
    click("#edition .by");
    await frame();
    if (!canvas.isConnected || !canvas.closest("#slope")) throw new Error("Print was lost");
    click("#take");
    await frame();
    click("#take");
    await frame();
    click("#profileLink");
    await frame();
    click("#profileLink");
  });
  await page.waitForSelector("#space[data-page=writing] #slope canvas");
  await page.waitForFunction(() => !document.getAnimations().some((a) => a.id === "page-turn"));
  assert.equal(await page.locator("body > img, .carried, .leaving-print").count(), 0);
  assert.equal(await page.getByRole("main").count(), 1);
  assert.equal(await focused(page), "profileLink");
});

if (engine === "chromium") {
  for (const width of [390, 1440]) {
    test("No layout shifts on page turns, even during input · " + width + "px", async (t) => {
      const page = await open(t, "index.html", width, { reducedMotion: "no-preference" });
      await page.waitForSelector("#draft:not([data-boot])[data-place]");
      const shifts = await page.evaluate(async () => {
        const shifts = [];
        // Include shifts that CLS normally excludes after a recent click.
        const report = (entries) =>
          entries.forEach((e) =>
            shifts.push({
              page: document.querySelector("#space").dataset.page,
              score: e.value,
              elements: e.sources.map(({ node }) => node?.id || node?.nodeName),
            })
          );
        const observer = new PerformanceObserver((list) => report(list.getEntries()));
        observer.observe({ type: "layout-shift", buffered: true });
        for (const selector of [
          ".headline",
          "#edition .by",
          ".n5-all",
          "#all-writing h2 a",
          "#edition .by",
          "#take",
          "#take",
          "#profileLink",
          "#take",
          "#profileLink",
          "#profileLink",
        ]) {
          document.querySelector(selector).click();
          await new Promise((resolve) => setTimeout(resolve, 380));
        }
        report(observer.takeRecords());
        observer.disconnect();
        return shifts;
      });
      assert.deepEqual(shifts, []);
    });
  }
}

test("The archive keeps the chosen landscape and puts its writer on land", async (t) => {
  const page = await open(t, "index.html", 390);
  const list = page.locator('a[data-route="all-writing"]');
  for (const [steps, label] of [
    [0, "Ireland"],
    [3, "Irish coast"],
    [1, "Black swans"],
    [1, "Alpine dusk"],
  ]) {
    for (let i = 0; i < steps; i++) {
      // The landing guards accidental double taps for 290 ms, even with motion off.
      await page.waitForTimeout(305);
      await page.locator("#beforeShot").press("Enter");
    }
    assert.equal(await page.locator("#shot").textContent(), label);
    await list.press("Enter");
    await page.waitForSelector("#all-writing .impression canvas:visible");
    await page.waitForFunction(
      () => document.querySelector("#all-writing .typist").style.opacity === "1"
    );
    assert.equal(await page.locator(".paper-boat").count(), 0);
    const person = await page.locator("#all-writing .typist").boundingBox();
    assert.ok(person.x >= 0 && person.x + person.width <= 390);
    if (label === "Irish coast") assert.ok(person.x + person.width / 2 > 195);
    await page.keyboard.press("Escape");
  }
});

test("A slow scene never blocks the essay or replaces a later choice on a small phone", async (t) => {
  // Intercept the hosted asset paths locally. Holding the second negative
  // lets us change pages in the middle of a request without a network timer.
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    reducedMotion: "no-preference",
    colorScheme: "dark",
  });
  const errors = [],
    requests = [];
  const gate = Promise.withResolvers();
  let hold = true;
  t.after(async () => {
    gate.resolve();
    await page.close();
    assert.deepEqual(errors, []);
  });
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(7500);
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "connection", { value: { saveData: true } })
  );
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== "https://nebela.test") return route.abort();
    const file = url.pathname.slice(1) || "index.html";
    if (file === "favicon.ico") return route.fulfill({ status: 204 });
    requests.push(file);
    if (hold && file.includes("saxer-small")) {
      await gate.promise;
    }
    await route.fulfill({ path: fileURLToPath(new URL("../dist/" + file, import.meta.url)) });
  });
  await page.goto("https://nebela.test/");
  await page.waitForSelector("#draft[data-place=cottage]:not([data-boot])");
  await frames(page);
  assert.deepEqual(
    requests.filter((path) => path.startsWith("photos/") && !path.includes("-thumb.")).sort(),
    ["photos/cottage-small.png", "photos/cottage-small.webp"]
  );
  // Count every requested byte, including duplicate requests. Wall-clock
  // timings vary across machines, but the cost of the first view is testable.
  const files = await Promise.all(
    requests.map((file) => stat(new URL("../dist/" + file, import.meta.url)))
  );
  const initial = files.reduce((total, file) => total + file.size, 0);
  assert.ok(initial < 750_000, "Data Saver first view in bytes: " + initial);
  const hit = (sel) =>
    page
      .locator(sel)
      .first()
      .evaluate((el) => el.click());
  const requested = page.waitForRequest(/saxer-small\.webp/);
  await hit("#afterShot");
  await requested;
  await hit("#tone");
  await hit('a[data-route="all-writing"]');
  await hit("#all-writing h2 a");
  await page.waitForSelector("#edition:not([hidden])");
  await page.waitForSelector("html[data-theme=light]", { state: "attached" });
  assert.ok(await page.locator("#edition article").isVisible());
  hold = false;
  gate.resolve();
  await page.keyboard.press("Escape");
  await page.waitForSelector("#all-writing .impression canvas");
  await page.keyboard.press("Escape");
  await page.waitForSelector("#draft[data-place=saxer]");
  assert.equal(await page.locator("#shot").textContent(), "Switzerland");
  assert.equal(await page.locator("#slope canvas").count(), 1);
  assert.ok(!requests.some((path) => /\.(?:jpg|epub|pdf)$/.test(path)));
});

test("Hosted links preserve the chosen card through page turns, Back and reload", async (t) => {
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  const origin = "https://nebela.test";
  page.setDefaultTimeout(5200);
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin) return route.abort();
    if (url.pathname === "/favicon.ico") return route.fulfill({ status: 204 });
    const file = url.pathname.slice(1) + (url.pathname.endsWith("/") ? "index.html" : "");
    const path = fileURLToPath(new URL("../dist/" + file, import.meta.url));
    if (!(await stat(path).catch(() => null))?.isFile()) {
      errors.push("Missing " + file);
      return route.fulfill({ status: 404 });
    }
    await route.fulfill({ path });
  });
  async function check(path, card, selector) {
    await page.waitForURL(origin + path);
    await page.waitForSelector(selector);
    assert.equal(
      await page.getAttribute("link[rel=canonical]", "href"),
      "https://nebela.dev" + path
    );
    assert.equal(
      await page.getAttribute('meta[property="og:image"]', "content"),
      "https://nebela.dev/og/ridge/" + card + ".png"
    );
    const files = await page
      .locator("link[rel=alternate],a[download]")
      .evaluateAll((els) => els.map((el) => el.href).filter(Boolean));
    for (const href of files)
      assert.doesNotMatch(
        href,
        /nebela\.test\/(about|blog|photos)\/(?:[^/]+\/)?(?:essay\.|article\.|feed\.|maksym-nebela-cv\.)/
      );
  }
  await page.goto(origin + "/");
  await check("/", "home", ".headline");
  await page.locator("#take").press("Enter");
  await check("/photos/", "photos", "#galleryPhoto");
  await page.reload();
  await check("/photos/", "photos", "#galleryPhoto");
  await page.waitForFunction(() => document.querySelector("#galleryPhoto")?.naturalWidth);
  await page.locator("#profileLink").press("Enter");
  await check("/about/", "about", "#aboutTitle");
  await page.goBack();
  await check("/photos/", "photos", "#galleryPhoto");
  await page.goForward();
  await check("/about/", "about", "#aboutTitle");
  await page.reload();
  await check("/about/", "about", "#aboutTitle");
  await page.locator("#profileLink").press("Enter");
  await check("/", "home", ".headline");
  await page.locator(".n5-all").press("Enter");
  await check("/blog/", "blog", "#archive-title");
  await page.locator("#all-writing h2 a").press("Enter");
  const article = "/blog/fe-sdet-fe-here-is-why/";
  await check(article, "article", "#essay-heading");
  await page.goBack();
  await check("/blog/", "blog", "#archive-title");
  await page.reload();
  await check("/blog/", "blog", "#archive-title");
  await page.goto(origin + article);
  await check(article, "article", "#essay-heading");
});
