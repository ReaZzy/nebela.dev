import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { resolve, sep } from "node:path";
import { createRequire } from "node:module";
import { chromium, webkit } from "playwright-core";

// Use the published paths and actual build output without starting a server.
const root = resolve("dist");
const host = "https://nebela.dev";
const post = "/blog/fe-sdet-fe-here-is-why/";
const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

async function visit(browser, t, { width = 390, script = true, reducedMotion = "reduce" } = {}) {
  const page = await browser.newPage({
    viewport: { width, height: width < 360 ? 568 : 844 },
    javaScriptEnabled: script,
    colorScheme: width < 800 ? "dark" : "light",
    reducedMotion,
  });
  const errors = [];
  page.setDefaultTimeout(7500);
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route("**/*", (route) => {
    const url = new URL(route.request().url());
    const path = decodeURIComponent(url.pathname);
    const file = resolve(root, "." + path + (path.endsWith("/") ? "index.html" : ""));
    if (url.origin !== host || !file.startsWith(root + sep) || !existsSync(file)) {
      errors.push("Unknown resource " + url);
      return route.abort();
    }
    return route.fulfill({ path: file });
  });
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

for (const engine of [chromium, webkit]) {
  test(engine.name(), async (suite) => {
    const browser = await engine.launch();
    suite.after(() => browser.close());

    await suite.test(
      "The N5 sky covers the page and the ridge has room below the controls",
      async (t) => {
        await Promise.all(
          [
            [320, 568],
            [390, 844],
            [1280, 720],
            [1440, 900],
          ].map(async ([width, height]) => {
            const page = await visit(browser, t, { width });
            await page.setViewportSize({ width, height });
            await page.goto(host + "/");
            await page.locator(".land[data-ready] .sky canvas").waitFor();
            const layout = await page.evaluate(() => {
              const box = (selector) => document.querySelector(selector).getBoundingClientRect();
              return {
                sky: Math.round(box(".sky canvas").height),
                page: document.documentElement.scrollHeight,
                clearance: box(".actor").top - box(".place").bottom,
                vertical: box(".frame:last-child").top > box(".frame:first-child").bottom,
              };
            });
            assert.equal(layout.sky, height, "sky height at " + width);
            assert.equal(layout.page, height, "page height at " + width);
            assert.ok(layout.clearance > 0, "walker below controls at " + width);
            if (width === 390) assert.ok(layout.vertical);
          })
        );
      }
    );

    await suite.test(
      "N5 motion plays on arrival, scene changes and photo navigation",
      async (t) => {
        const page = await visit(browser, t, { width: 1200, reducedMotion: "no-preference" });
        await page.addInitScript(() => {
          window.pageAnimations = [];
          window.addEventListener("animationstart", (event) =>
            window.pageAnimations.push(event.animationName)
          );
          window.addEventListener("pagereveal", (event) => {
            event.viewTransition?.ready.then(() => {
              window.pageAnimations.push(
                ...document.getAnimations().map((animation) => animation.animationName)
              );
            });
          });
          window.ridgeOpened = false;
          new MutationObserver(() => {
            if (document.querySelector(".land[data-boot] .opening")) window.ridgeOpened = true;
          }).observe(document, { subtree: true, childList: true });
        });
        await page.goto(host + "/");
        await page.waitForFunction(() => window.ridgeOpened);
        await page.locator(".land[data-running=true]").waitFor();
        const initial = await page.locator(".actor").evaluate((el) => el.style.transform);
        await page.waitForFunction(
          (before) => document.querySelector(".actor").style.transform !== before,
          initial
        );
        await page.locator("[data-place=steam]").click();
        await page.evaluate(() => {
          for (let i = 0; i < 10; i++) document.querySelector(".arrows button:last-child").click();
        });
        assert.equal(await page.locator(".land").getAttribute("data-art"), "steam");
        await page.waitForFunction(
          () => document.querySelector(".land[data-art=steam] .print canvas")?.style.height
        );
        await page.waitForFunction(() => !document.querySelector(".print canvas").style.height);
        const pixels = () => page.locator(".outside").evaluate((canvas) => canvas.toDataURL());
        const weather = await pixels();
        await page.waitForFunction(
          (previous) => document.querySelector(".outside").toDataURL() !== previous,
          weather
        );
        await page.locator(".motion").click();
        const paused = await pixels();
        await page.evaluate(
          () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
        );
        assert.ok((await pixels()) === paused);
        await page.locator(".motion").click();
        await page.locator("#view").click();
        await page.waitForURL("**/photos/on-the-ridge/#steam");
        await page.locator("#steam:not([hidden])").waitFor();
        await page.waitForFunction(() => window.pageAnimations.includes("arrive"));
        await page.locator("#steam .enlarge").click();
        await page.locator("#lightbox[open] img").waitFor();
        await page.keyboard.press("Escape");
        await page.locator("#steam .enlarge:focus").waitFor();
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction(
          () =>
            document.querySelector(".album figure:not([hidden])").id !== "steam" &&
            !document.querySelector(".album > img")
        );
      }
    );

    await suite.test(
      "The reader carries the selected waterline and signs the last page",
      async (t) => {
        const page = await visit(browser, t, { reducedMotion: "no-preference" });
        await page.goto(host + "/");
        await page.locator(".land[data-ready]").waitFor();
        await page.locator("[data-place=water]").click();
        await page.locator(".read").click();
        await page.waitForURL(host + post);
        await page.locator('.meter img[src$="trail-water.webp"]').waitFor({ state: "attached" });
        await page.waitForFunction(
          () => document.querySelector(".cut .body").style.display === "none"
        );
        await page.evaluate(() => document.querySelector(".signature").scrollIntoView());
        await page.waitForFunction(
          () => document.querySelector(".signature").getAnimations({ subtree: true }).length > 0
        );
      }
    );

    await suite.test("All four characters animate and respond to the motion control", async (t) => {
      const page = await visit(browser, t);
      await page.goto(host + "/");
      const land = page.locator(".land");
      const motion = land.locator(".motion");
      await motion.click();
      async function checkPose(character, part) {
        assert.equal(await land.getAttribute("data-character"), character);
        const element = await land.locator(".actor .pose .figure:visible " + part).elementHandle();
        const initial = await element.getAttribute("transform");
        await page.waitForFunction(
          (pose) => pose.element.getAttribute("transform") !== pose.initial,
          { element, initial }
        );
        await land.locator(".actor").click();
      }
      await checkPose("walk", ".nod");
      await checkPose("photo", ".scope > g");
      await checkPose("run", ".nod");
      await checkPose("code", ".typeleft");
      await motion.click();
      assert.equal(await land.getAttribute("data-paused"), "true");
    });

    await suite.test(
      "The chapter marker follows reflow and scrolling in both directions",
      async (t) => {
        const page = await visit(browser, t, { width: 1440 });
        await page.goto(host + post);
        await page.evaluate(() => document.fonts.ready);
        async function checkSection(id) {
          await page.locator("#" + id).evaluate((heading) => heading.scrollIntoView());
          await page
            .locator(`.outline a[aria-current="location"][href="#${id}"]`)
            .waitFor({ state: "attached" });
        }
        const first = page.locator('.fold[aria-controls="sub-being-a-sdet"]');
        const second = page.locator('.fold[aria-controls="sub-coming-back"]');
        await checkSection("reduce-friction");
        assert.equal(await first.getAttribute("aria-expanded"), "true");
        await checkSection("coming-back");
        assert.equal(await first.getAttribute("aria-expanded"), "false");
        assert.equal(await second.getAttribute("aria-expanded"), "true");
        await checkSection("being-a-sdet");
        assert.equal(await first.getAttribute("aria-expanded"), "true");
        assert.equal(await second.getAttribute("aria-expanded"), "false");
        await page.setViewportSize({ width: 1080, height: 720 });
        await checkSection("being-a-sdet");
        await checkSection("have-meaningful-error-messages");
      }
    );

    await suite.test("Light paper keeps dark outlines without JavaScript", async (t) => {
      const page = await visit(browser, t, { width: 1280, script: false });
      await page.goto(host + "/");
      const stroke = await page
        .locator('.actor .figure:first-child [stroke="#f3f0e7" i]')
        .first()
        .evaluate((el) => getComputedStyle(el).stroke);
      assert.equal(stroke, "rgb(24, 41, 31)");
    });

    await suite.test(
      "Writing keeps the pixel titles, and reading works with a keyboard",
      async (t) => {
        const page = await visit(browser, t);
        await page.goto(host + "/");
        await page.locator('.mast a[href="/blog/"]').click();
        await page.locator(".posts h2").waitFor();
        await page.evaluate(() => document.fonts.ready);
        const titles = await page
          .locator(".archive-title h1,.posts h2")
          .evaluateAll((nodes) =>
            nodes.map((el) => [
              getComputedStyle(el).fontFamily,
              getComputedStyle(el).fontVariationSettings,
            ])
          );
        assert.ok(titles.length >= 2);
        for (const [family] of titles) assert.match(family, /Geist Pixel/);
        assert.match(titles[0][1], /ELSH["']? 1$/);
        assert.equal(titles[1][1], "normal");
        await page.locator(".formats summary").click();
        await page.evaluate(() =>
          Object.defineProperty(navigator, "clipboard", {
            value: {
              writeText: async (text) => {
                window.copied = text;
              },
            },
          })
        );
        assert.equal(await page.locator('.formats a[type="text/markdown"]').count(), 0);
        await page.getByRole("button", { name: "Copy Markdown" }).click();
        await page.waitForFunction(() => window.copied);
        assert.ok(
          (await page.evaluate(() => window.copied)).includes("Software Developer in Test")
        );
        assert.equal(
          await page.evaluate(() => window.copied),
          readFileSync("dist" + post + "article.md", "utf8")
        );
        await page.locator(".posts h2 a").click();
        assert.ok(await page.locator(".topline").evaluate((el) => el.offsetHeight < 70));
        await page.locator(".open-menu").click();
        await page.keyboard.press("Escape");
        await page.locator(".open-menu:focus").waitFor();
        await page.keyboard.press("Enter");
        await page.locator('.fold[aria-controls="sub-being-a-sdet"]').press("Enter");
        const id = "have-meaningful-error-messages";
        await page.locator(`.outline a[href="#${id}"]`).press("Enter");
        await page.locator("#" + id + ":focus").waitFor();
        await page
          .locator(`.outline a[aria-current][href="#${id}"]`)
          .waitFor({ state: "attached" });
        await page.locator(".sketch a").first().click();
        await page.locator("#picture[open]").waitFor();
        await page.keyboard.press("Escape");
        await page.locator("#picture[open]").waitFor({ state: "detached" });
        await page.locator(".after .return").click();
        await page.waitForURL(host + "/blog/");
      }
    );

    await suite.test(
      "The landscape opens the selected frame and browser Back restores it",
      async (t) => {
        const page = await visit(browser, t, { width: 1440 });
        await page.goto(host + "/");
        await page.locator('.land[data-paused="true"] .motion:not([hidden])').waitFor();
        await page.locator(".actor").click();
        assert.equal(await page.locator(".land").getAttribute("data-character"), "photo");
        await page.locator(".rail a").first().press("ArrowRight");
        await page.keyboard.press("ArrowRight");
        const selected = await page.locator('.rail a[aria-pressed="true"]').getAttribute("href");
        await page.locator("#view").click();
        await page.waitForURL(host + selected);
        await page.locator(".enhanced").waitFor();
        const id = selected.split("#")[1];
        const current = page.locator(".album figure:not([hidden])");
        assert.equal(await current.getAttribute("id"), id);
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction((previous) => location.hash !== "#" + previous, id);
        await page.goBack();
        await page.locator("#" + id + ":visible").waitFor();
        await page.goBack();
        await page.waitForURL(host + "/");
        assert.equal(await page.locator("#view").getAttribute("href"), host + selected);
      }
    );

    await suite.test(
      "Without scripts a reader can reach a section, a download or a specific picture",
      async (t) => {
        const page = await visit(browser, t, { width: 320, script: false });
        await page.goto(host + post);
        await page.locator(".contents-link").click();
        await page.locator('.outline a[href="#coming-back"]').click();
        await page.waitForURL(host + post + "#coming-back");
        await page.locator("#coming-back:target").waitFor();
        assert.ok(
          await page
            .locator("#coming-back")
            .evaluate((el) => el.getBoundingClientRect().top < innerHeight / 2)
        );
        await page.locator(".formats summary").click();
        assert.ok(await page.locator('.formats a[type="application/pdf"]').isVisible());
        assert.equal(await page.locator('.formats a[type="text/markdown"]').count(), 0);
        await page.goto(host + "/");
        await page.locator('[data-place="steam"]').click();
        await page.locator("#steam:target").waitFor();
        assert.equal(await page.locator(".album figure:visible").count(), 8);
      }
    );

    await suite.test(
      "Portrait and landscape frames keep gallery navigation in place",
      async (t) => {
        const page = await visit(browser, t);
        await page.goto(host + "/photos/coast-and-city/");
        const links = page.locator(".series-links");
        await page.locator(".enhanced .pager").waitFor();
        const top = await links.evaluate((el) => el.offsetTop);
        const current = page.locator(".album figure:not([hidden]) img");
        const landscape = (img) => img.width > img.height;
        assert.equal(await current.evaluate(landscape), true);
        await page.locator(".photo-index a").nth(4).click();
        assert.equal(await current.evaluate(landscape), false);
        assert.equal(await links.evaluate((el) => el.offsetTop), top);
        assert.equal(await page.locator(".album figure:visible").count(), 1);
      }
    );
    if (engine === chromium)
      await suite.test(
        "No axe violations or horizontal overflow in either color scheme",
        async (t) => {
          const pages = [
            "/",
            "/blog/",
            post,
            "/photos/",
            "/photos/on-the-ridge/",
            "/about/",
            "/cv/",
          ];
          await Promise.all(
            [390, 1440].map(async (width) => {
              const page = await visit(browser, t, { width });
              const checkPage = async (path) => {
                await page.goto(host + path);
                await page.addScriptTag({ path: axe });
                const errors = await page.evaluate(async () => {
                  await document.fonts.ready;
                  const { violations } = await window.axe.run();
                  const issues = violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
                  if (document.documentElement.scrollWidth > innerWidth + 1)
                    issues.push("horizontal overflow");
                  return issues;
                });
                assert.deepEqual(errors, [], width + " " + path + " " + JSON.stringify(errors));
              };
              for (const path of pages) {
                // Keep navigation sequential within a tab, with one tab per color scheme.
                // oxlint-disable-next-line no-await-in-loop
                await checkPage(path);
              }
            })
          );
        }
      );
  });
}
