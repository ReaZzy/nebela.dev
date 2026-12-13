import { test } from "node:test";
import assert from "node:assert/strict";
import { md } from "./story.mjs";
import { chromium } from "playwright-core";

test("Resizing preserves essay text and footnote navigation", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
    await page.goto(new URL("../dist/article.html", import.meta.url).href);
    await page.evaluate(() => document.fonts.ready);
    const paragraphs = page.locator(".prose > p");
    const original = await paragraphs.allTextContents();
    for (const width of [1440, 1280, 1024, 900, 320, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      );
      const box = await page.locator("#essay-main").boundingBox();
      assert.ok(Math.abs(box.x + box.width / 2 - width / 2) < 1);
      assert.deepEqual(await paragraphs.allTextContents(), original);
      assert.equal(await page.locator(".set-line").count(), 0);
      assert.ok(
        await paragraphs.evaluateAll((items) =>
          items.every(
            (p) => getComputedStyle(p).textAlign !== "justify" && p.scrollWidth <= p.clientWidth + 1
          )
        )
      );
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    }
    await page.evaluate(() =>
      Object.defineProperty(navigator, "clipboard", {
        value: { writeText: async (text) => (window.copied = text) },
      })
    );
    const copy = page.locator(".copy-md");
    const initial = await copy.boundingBox();
    await copy.click();
    assert.equal(await page.evaluate(() => window.copied), md);
    assert.equal(await copy.textContent(), "Copied");
    assert.deepEqual(await copy.boundingBox(), initial);
    await page.getByRole("button", { name: "Copy Markdown" }).waitFor({ timeout: 3000 });
    await page.evaluate(() => {
      navigator.clipboard.writeText = async () => {
        throw new Error("Clipboard unavailable");
      };
      document.execCommand = (command) => {
        const clipboardData = new DataTransfer();
        const event = new ClipboardEvent(command, { clipboardData, cancelable: true });
        document.dispatchEvent(event);
        window.fallback = clipboardData.getData("text/plain");
        return event.defaultPrevented;
      };
    });
    await copy.click();
    assert.equal(await page.evaluate(() => window.fallback), md);
    assert.equal(await copy.textContent(), "Copied");
    assert.ok(await page.locator(".manual").isHidden());
    await page.evaluate(() => {
      document.execCommand = () => false;
    });
    await copy.click();
    assert.equal(await copy.textContent(), "Copy manually");
    const fallback = page.locator(".manual textarea");
    assert.ok(await fallback.isVisible());
    assert.equal(await fallback.inputValue(), md);
    assert.ok(
      await fallback.evaluate(
        (el) =>
          document.activeElement === el &&
          el.selectionStart === 0 &&
          el.selectionEnd === el.value.length
      )
    );
    await page.locator("#ref-1").click();
    assert.equal(await page.locator("#note-1:target").count(), 1);
    await page.locator("#note-1 a").click();
    assert.equal(await page.locator("#ref-1:target").count(), 1);
  } finally {
    await browser.close();
  }
});

test("Desktop chapters follow the essay while progress and actions stay anchored", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(new URL("../dist/article.html", import.meta.url).href);
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440, 1024]) {
      await page.setViewportSize({ width, height: 720 });
      const positions = async (y) =>
        page.evaluate(async (top) => {
          window.scrollTo(0, top);
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          );
          return [".cut", ".copy-md", ".downloads a[download$='.pdf']"].map(
            (selector) => document.querySelector(selector).getBoundingClientRect().top
          );
        }, y);
      const initial = await positions(0);
      for (const y of [80, 2500, 100000]) assert.deepEqual(await positions(y), initial);
      for (const id of ["being-a-sdet", "coming-back", "being-a-sdet", "opening"]) {
        await page.locator("#" + id).evaluate((el) => el.scrollIntoView());
        await page.locator(`nav a[href="#${id}"][aria-current]`).waitFor();
        const open = await page
          .locator(".outline details[open]")
          .evaluateAll((items) => items.map((el) => el.previousElementSibling.hash));
        assert.deepEqual(open, id === "opening" ? [] : ["#" + id]);
      }
    }
  } finally {
    await browser.close();
  }
});

test("Mobile header scrolls away, walker navigates and sharing follows the footnote", async () => {
  const browser = await chromium.launch();
  try {
    for (const [width, variant] of [
      [320, "ridge"],
      [390, "ridge"],
      [390, "badge"],
      [320, "open"],
      [390, "open"],
      [909, "open"],
      [390, "clock"],
      [390, "split"],
      [390, "panorama"],
      [390, "glimpse"],
    ]) {
      const page = await browser.newPage({ viewport: { width, height: 720 } });
      page.setDefaultTimeout(3000);
      await page.goto(new URL("../dist/article.html?trail=" + variant, import.meta.url).href);
      await page.evaluate(() => document.fonts.ready);
      const trail = page.locator(".mobile-trail");
      assert.equal(await trail.getAttribute("data-trail"), variant);
      const walker = trail.locator(".figure");
      const start = await walker.boundingBox();
      await page.locator(".outline > summary").click();
      await page.locator('nav a[href="#being-a-sdet"]').click();
      await page.waitForFunction(
        () => document.querySelector("#being-a-sdet").getBoundingClientRect().top < 80
      );
      assert.ok((await page.locator("#being-a-sdet").boundingBox()).y >= 0);
      assert.ok((await page.locator(".by.large").boundingBox()).y < 0);
      if (variant === "open") {
        assert.match(await trail.locator(".trail-label").innerText(), /^\d+%$/);
        assert.equal(
          await page.locator(".spread").evaluate((el) => getComputedStyle(el).clipPath),
          "none"
        );
        assert.equal(
          await page.locator("#edition").evaluate((el) => getComputedStyle(el, "::after").content),
          "none"
        );
        const row = await trail.boundingBox();
        const spread = await page.locator(".spread").boundingBox();
        assert.equal(row.height, 44);
        assert.equal(row.y, 0);
        const pageScroll = await page.evaluate(() => ({
          page: document.scrollingElement.scrollTop,
          nested: document.querySelector(".spread").scrollTop,
        }));
        assert.equal(pageScroll.nested, 0);
        assert.ok(pageScroll.page > 0);
        assert.equal(row.y + row.height, spread.y + pageScroll.page);
        await trail.locator(".cut").click();
      } else await trail.click();
      await page.locator('.chapter-sheet a[href="#being-a-sdet"] + details[open]').waitFor();
      await page.locator('.chapter-sheet a[href="#coming-back"]').click();
      await page.locator(".chapter-sheet").waitFor({ state: "hidden" });
      await page.waitForFunction(
        () => document.querySelector("#coming-back").getBoundingClientRect().top < 100
      );
      assert.equal(await page.evaluate(() => document.activeElement.id), "coming-back");
      const box = await trail.locator(".cut").boundingBox();
      await page.mouse.move(box.x + box.width * 0.8, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.1, box.y + box.height / 2, { steps: 5 });
      await page.mouse.up();
      assert.ok(
        await page.evaluate(() => {
          const scroller = document.querySelector(".spread").scrollTop
            ? document.querySelector(".spread")
            : document.scrollingElement;
          return scroller.scrollTop / scroller.scrollHeight < 0.2;
        })
      );
      assert.ok(await page.locator(".chapter-sheet").isHidden());
      await trail.press("End");
      await page.locator('.mobile-trail[aria-label*="100%"]').waitFor();
      assert.ok((await walker.boundingBox()).x > start.x + 60);
      const note = await page.locator(".footnotes").boundingBox();
      const share = await page.locator(".downloads").boundingBox();
      assert.ok(
        share.y >= note.y + note.height &&
          share.y + share.height <= (variant === "open" ? 720 : (await trail.boundingBox()).y)
      );
      await page.close();
    }
  } finally {
    await browser.close();
  }
});

test("Chapter folds animate in both directions and respect reduced motion", async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1440, height: 840 } });
    await page.goto(new URL("../dist/article.html", import.meta.url).href);
    await page.evaluate(() => document.fonts.ready);
    const fold = page.locator(".outline details").first();
    for (const reducedMotion of ["no-preference", "reduce"]) {
      await page.emulateMedia({ reducedMotion });
      for (const open of [true, false]) {
        const heights = await fold.evaluate(async (el, open) => {
          const samples = [el.offsetHeight];
          el.open = open;
          const start = performance.now();
          do {
            await new Promise(requestAnimationFrame);
            samples.push(el.offsetHeight);
          } while (performance.now() - start < 220);
          return samples;
        }, open);
        assert.equal(heights.at(-1) > heights[0], open);
        const intermediate = heights.some((h) => h > 0 && h < Math.max(...heights));
        assert.equal(intermediate, reducedMotion === "no-preference");
      }
    }
  } finally {
    await browser.close();
  }
});
