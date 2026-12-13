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

// Allow font loading, ResizeObserver delivery and the batched layout to finish.
async function settleType(page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((done) =>
      requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(done)))
    );
  });
}

for (const engine of [chromium, webkit]) {
  test(engine.name(), async (suite) => {
    const browser = await engine.launch();
    suite.after(() => browser.close());

    await suite.test(
      "Native wrapping preserves Find, selection, links and print reflow",
      async (t) => {
        const page = await visit(browser, t);
        await page.goto(host + post);
        await settleType(page);
        const original = readFileSync(resolve(root, "." + post, "index.html"), "utf8");
        const text = await page.evaluate((html) => {
          const source = new DOMParser().parseFromString(html, "text/html");
          const prose = document.querySelector(".prose");
          if (prose.textContent !== source.querySelector(".prose").textContent) return;
          const p = prose.querySelector("p");
          if (p.children.length || p.clientHeight <= parseFloat(getComputedStyle(p).lineHeight))
            return;
          const phrase = p.textContent;
          const selection = getSelection();
          if (!window.find(phrase)) return;
          selection.removeAllRanges();
          const range = new Range();
          range.selectNodeContents(p);
          selection.addRange(range);
          return p.textContent;
        }, original);
        assert.ok(text, "The original words must remain searchable across a line break");
        await page.setViewportSize({ width: 440, height: 844 });
        await settleType(page);
        assert.equal(await page.evaluate(() => getSelection().toString()), text);
        await page.evaluate(() => getSelection().removeAllRanges());
        await page.locator("#ref-1").focus();
        await page.setViewportSize({ width: 375, height: 844 });
        await settleType(page);
        assert.equal(await page.locator("#ref-1:focus").getAttribute("href"), "#note-1");
        assert.equal(await page.locator("#ref-1").count(), 1);
        await page.emulateMedia({ media: "print" });
        await settleType(page);
        assert.ok(
          await page
            .locator(".prose p")
            .evaluateAll((paragraphs) =>
              paragraphs.every((p) => p.scrollWidth <= p.clientWidth + 1)
            )
        );
      }
    );

    await suite.test("Shared typography adapts to narrow screens and enlarged text", async (t) => {
      const page = await visit(browser, t);
      const checkPage = async (path, selector) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto(host + path);
        await settleType(page);
        if (selector) {
          assert.ok(
            await page
              .locator(selector)
              .first()
              .evaluate(
                (el) =>
                  getComputedStyle(el).whiteSpace !== "nowrap" &&
                  el.scrollWidth <= el.clientWidth + 1
              ),
            path
          );
        }
        await page.addStyleTag({ content: "html { font-size: 200% }" });
        await page.setViewportSize({ width: 320, height: 740 });
        await settleType(page);
        assert.ok(
          await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
          path
        );
      };
      await checkPage("/blog/", ".posts p");
      await checkPage(post, ".prose p");
      await checkPage("/about/", "#experience p");
      await checkPage("/cv/", ".cv li");
      await checkPage("/photos/");
      await checkPage("/photos/on-the-ridge/", ".album figure:not([hidden]) p");
      await checkPage("/", ".read h1");
      await page.setViewportSize({ width: 910, height: 844 });
      await page.locator('[data-place="water"]').click();
      await settleType(page);
      const controls = await page.locator(".place").boundingBox();
      const summary = await page.locator(".read p").boundingBox();
      assert.ok(controls.y >= summary.y + summary.height);
    });

    await suite.test(
      "Photographs remain in their layout during navigation and a slow frame change",
      async (t) => {
        const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
        await page.goto(host + "/");
        const transitionName = (el) => getComputedStyle(el).viewTransitionName;
        assert.equal(
          await page.locator(".frame[aria-pressed=true] img").evaluate(transitionName),
          "none"
        );
        const gate = Promise.withResolvers();
        await page.route("**/photos/saxer-small.webp", async (route) => {
          await gate.promise;
          await route.fallback();
        });
        try {
          await page.locator("#view").click();
          const current = page.locator(".album figure:not([hidden])");
          await page.locator(".photo-index a[aria-current]").waitFor();
          assert.equal(await current.locator("img").evaluate(transitionName), "none");
          await page.locator(".photo-index a").nth(1).click();
          await page.waitForURL("**/#saxer");
          assert.equal(await current.getAttribute("id"), "cottage");
          await page.setViewportSize({ width: 390, height: 844 });
          assert.equal(await page.locator(".album > img").count(), 0);
        } finally {
          gate.resolve();
        }
        await page.locator("#saxer:not([hidden])").waitFor();
        await page.locator("[data-outgoing]").waitFor({ state: "detached" });
        assert.equal(await page.locator(".album figure:visible").count(), 1);
      }
    );

    await suite.test(
      "About keeps the masthead steady without reserving a blank strip beside the landscape",
      async (t) => {
        const page = await visit(browser, t, { width: 1280 });
        await page.goto(host + "/about/");
        await page.locator(".land[data-ready]").waitFor();
        const checkSize = async (width, height) => {
          await page.setViewportSize({ width, height });
          await page.waitForFunction(
            () =>
              document.querySelector(".sky canvas").getBoundingClientRect().height === innerHeight
          );
          await settleType(page);
          const layout = await page.evaluate(() => {
            const viewport = document.documentElement;
            const before = document.querySelector(".mast").getBoundingClientRect();
            viewport.style.overflowY = "scroll";
            const after = document.querySelector(".mast").getBoundingClientRect();
            viewport.style.removeProperty("overflow-y");
            return [
              viewport.scrollHeight - innerHeight,
              document.querySelector(".land").getBoundingClientRect().right - innerWidth,
              after.x - before.x,
              after.width - before.width,
            ];
          });
          assert.deepEqual(layout, [0, 0, 0, 0], width + "px");
        };
        await checkSize(1280, 720);
        await checkSize(1366, 768);
        await checkSize(1440, 900);
        await page.setViewportSize({ width: 390, height: 844 });
        await settleType(page);
        assert.ok(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight));
      }
    );

    await suite.test(
      "Masthead stays anchored across layouts and light ink survives theme changes",
      async (t) => {
        await Promise.all(
          [390, 1440].map(async (width) => {
            const page = await visit(browser, t, { width, reducedMotion: "no-preference" });
            await page.goto(host + "/");
            const positions = () =>
              page.locator(".brand, .mast nav a, .tone").evaluateAll((els) =>
                els.map((el) => {
                  const rect = el.getBoundingClientRect();
                  return [rect.x, rect.y, rect.width, rect.height];
                })
              );
            const home = await positions();
            assert.equal(home[0][1], home[1][1]);
            if (width === 390) {
              await page.locator(".tone").click();
              await page.waitForSelector('html[data-theme="light"]:not([data-switching])');
              await page.locator('.land[data-exposure="light"]').waitFor();
            }
            assert.equal(
              await page.locator(".read h1").evaluate((el) => getComputedStyle(el).color),
              "rgb(7, 20, 14)"
            );
            async function compare(path) {
              await page.goto(host + path);
              assert.deepEqual(await positions(), home, path);
            }
            await compare("/blog/");
            await compare("/photos/");
            await compare("/photos/on-the-ridge/");
            await compare("/about/");
            await compare("/cv/");
            await compare("/404.html");
            await page.goto(host + post);
            const drawing = page.locator(".sketch img").first();
            const ink = (el) => getComputedStyle(el).filter;
            assert.match(await drawing.evaluate(ink), /brightness\(0\.23\)/);
            await drawing.click();
            assert.equal(
              await page.locator("#picture img").evaluate(ink),
              await drawing.evaluate(ink)
            );
          })
        );
      }
    );

    await suite.test("A shorter landscape stays grounded throughout the dissolve", async (t) => {
      const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
      await page.goto(host + "/?scene=cliff");
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      await page.evaluate(() => {
        window.gaps = [];
        const land = document.querySelector(".land");
        function sample() {
          const canvas = land.querySelector(".print canvas");
          if (canvas.style.height) {
            window.gaps.push(
              land.getBoundingClientRect().bottom - canvas.getBoundingClientRect().bottom
            );
          }
          if (!window.gaps.length || canvas.style.height) requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      await page.click("[data-place=cottage]");
      await page.waitForFunction(
        () => window.gaps.length && !document.querySelector(".print canvas").style.height
      );
      assert.ok(await page.evaluate(() => window.gaps.every((gap) => Math.abs(gap) < 1)));
    });

    await suite.test("Landscape morphs persist across Home, About and Writing", async (t) => {
      const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
      await page.goto(host + "/?scene=saxer");
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      await page.evaluate(() => {
        window.initialLand = document.querySelector(".land");
      });

      await page.click('.mast a[href="/about/"]');
      await page.waitForURL(host + "/about/");
      await page.waitForFunction(
        () =>
          document.body.classList.contains("profile") &&
          !document.documentElement.hasAttribute("data-land-morph") &&
          !document.querySelector(".print canvas")?.style.height &&
          document.querySelector(".sky")?.children.length === 1
      );
      assert.deepEqual(
        await page.evaluate(() => ({
          sameNode: document.querySelector(".land") === window.initialLand,
          boot: document.querySelector(".land").hasAttribute("data-boot"),
          art: document.querySelector(".land").dataset.art,
          character: document.querySelector(".land").dataset.character,
        })),
        { sameNode: true, boot: false, art: "saxer", character: "walk" }
      );

      await page.click('.mast a[href="/blog/"]');
      await page.waitForURL(host + "/blog/");
      await page.waitForFunction(
        () =>
          document.body.classList.contains("archive") &&
          document.querySelector(".land")?.dataset.character === "code" &&
          !document.documentElement.hasAttribute("data-land-morph") &&
          !document.querySelector(".print canvas")?.style.height &&
          document.querySelector(".sky")?.children.length === 1
      );
      assert.deepEqual(
        await page.evaluate(() => ({
          sameNode: document.querySelector(".land") === window.initialLand,
          art: document.querySelector(".land").dataset.art,
          character: document.querySelector(".land").dataset.character,
        })),
        { sameNode: true, art: "saxer", character: "code" }
      );

      await page.click(".mast a.brand");
      await page.waitForURL(host + "/");
      await page.waitForFunction(
        () =>
          document.body.classList.contains("cover") &&
          document.querySelector(".land")?.dataset.character === "walk" &&
          !document.documentElement.hasAttribute("data-land-morph") &&
          !document.querySelector(".print canvas")?.style.height &&
          document.querySelector(".sky")?.children.length === 1
      );
      assert.deepEqual(
        await page.evaluate(() => ({
          sameNode: document.querySelector(".land") === window.initialLand,
          hasRail: Boolean(document.querySelector(".rail")),
          art: document.querySelector(".land").dataset.art,
          pressed: document.querySelector(".frame[aria-pressed=true]")?.dataset.place,
          character: document.querySelector(".land").dataset.character,
        })),
        { sameNode: true, hasRail: true, art: "saxer", pressed: "saxer", character: "walk" }
      );
    });

    await suite.test("The footer blends a delayed landscape into the page", async (t) => {
      const page = await visit(browser, t, { reducedMotion: "no-preference" });
      await page.goto(host + "/photos/");
      const gate = Promise.withResolvers();
      await page.route("**/scenes/cottage.png", async (route) => {
        await gate.promise;
        await route.fallback();
      });
      await page.addInitScript(() => {
        window.blend = [];
        document.addEventListener("animationstart", (event) => {
          if (event.animationName !== "develop-scene" || !event.target.matches(".plate")) return;
          const sample = () => {
            const opacity = (selector) =>
              Number(getComputedStyle(document.querySelector(selector)).opacity);
            const live = opacity(".plate");
            window.blend.push([
              live,
              opacity(".impression"),
              document.documentElement.scrollHeight,
            ]);
            if (live < 1) requestAnimationFrame(sample);
          };
          sample();
        });
      });
      try {
        await page.locator('.mast a[href="/blog/"]').click();
        await page.locator(".impression").waitFor();
        assert.equal(await page.locator(".land[data-ready]").count(), 0);
      } finally {
        gate.resolve();
      }
      await page.locator(".land[data-ready]").waitFor();
      await page.locator(".impression").waitFor({ state: "hidden" });
      const frames = await page.evaluate(() => window.blend);
      assert.ok(frames.some(([live, preview]) => live > 0 && live < 1 && preview > 0));
      assert.ok(
        frames.every(([live, preview]) => live + preview >= 0.99),
        JSON.stringify(frames)
      );
      const height = await page.evaluate(() => document.body.clientHeight);
      assert.ok(frames.every(([, , scrollHeight]) => scrollHeight <= height + 1));
    });

    await suite.test("Reload replays the grounded ridge and keeps the footer alive", async (t) => {
      const page = await visit(browser, t, { reducedMotion: "no-preference" });
      await page.goto(host + "/");
      await page.addInitScript(() => {
        window.ridgeFrames = [];
        const draw = CanvasRenderingContext2D.prototype.drawImage;
        CanvasRenderingContext2D.prototype.drawImage = function (source, ...args) {
          if (this.canvas.classList.contains("opening")) {
            const ink = source === document.querySelector(".print canvas");
            if (!window.ridgeFrames.length) {
              const { width, height } = source;
              const row = source.getContext("2d").getImageData(0, height - 2, width, 1).data;
              window.firstInk = [0.1, 0.5, 0.9].map((fraction) => {
                const k = Math.floor(width * fraction) * 4;
                return row[k] === row[k + 1] && row[k] === row[k + 2] && row[k + 3] > 0;
              });
            }
            window.ridgeFrames.push({
              ink,
              opacity: this.globalAlpha,
              bottom: this.canvas.getBoundingClientRect().bottom,
            });
          }
          return draw.call(this, source, ...args);
        };
      });
      await page.reload();
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      const bottom = await page
        .locator(".land")
        .evaluate((el) => el.getBoundingClientRect().bottom);
      const frames = await page.evaluate(() => window.ridgeFrames);
      assert.ok(frames.length > 1);
      assert.deepEqual(await page.evaluate(() => window.firstInk), [true, true, true]);
      assert.equal(frames[0].opacity, 1);
      assert.ok(frames.some((frame) => frame.ink && frame.opacity > 0.9));
      assert.ok(frames.every((frame) => Math.abs(frame.bottom - bottom) < 1));
      const pose = await page.locator(".actor").evaluate((el) => el.style.transform);
      await page.waitForFunction(
        (initial) => document.querySelector(".actor").style.transform !== initial,
        pose
      );
      const sky = await page.locator(".outside").evaluate((canvas) => canvas.toDataURL());
      await page.waitForFunction(
        (initial) => document.querySelector(".outside").toDataURL() !== initial,
        sky
      );
    });

    await suite.test("Reload keeps first-paint geometry while modules are delayed", async (t) => {
      const paths = [
        "/",
        "/blog/",
        post,
        "/about/",
        "/cv/",
        "/photos/",
        "/photos/on-the-ridge/#steam",
        "/photos/coast-and-city/",
        "/404.html",
      ];
      const measure = () => {
        const boxes = [
          ...document.querySelectorAll(
            ".mast, .mast nav, .brand, main, h1, h2, .place, .frame, .topline, .return, .outline, .photo-head, .album, .series-links, .credit, .land"
          ),
        ].map((el) => {
          const { x, y, width, height } = el.getBoundingClientRect();
          return [el.classList[0] || el.tagName, ...[x, y, width, height].map(Math.round)];
        });
        // A word can jump to another line without changing the box height.
        const words = [];
        const range = new Range();
        for (const el of document.querySelectorAll(".read h1, .read p")) {
          const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
          let node;
          while ((node = walker.nextNode())) {
            for (const match of node.data.matchAll(/\S+/gu)) {
              range.setStart(node, match.index);
              range.setEnd(node, match.index + match[0].length);
              const rect = range.getBoundingClientRect();
              words.push([match[0], Math.round(rect.x), Math.round(rect.y)]);
            }
          }
        }
        return { boxes, words };
      };
      await Promise.all(
        [390, 1440].map(async (width) => {
          const page = await visit(browser, t, { width, reducedMotion: "no-preference" });
          await page.addInitScript(() => {
            window.entries = [];
            document.addEventListener("animationstart", (event) => {
              if (["unfold", "chapter-in"].includes(event.animationName))
                window.entries.push(event.target.className);
            });
          });
          // The same tab must finish each reload before visiting the next URL.
          /* oxlint-disable no-await-in-loop */
          for (const path of paths) {
            await page.goto(host + path);
            const { promise, resolve: resume } = Promise.withResolvers();
            const hold = async (route) => {
              await promise;
              await route.fallback();
            };
            await page.route("**/_astro/*.js", hold);
            let initial;
            try {
              await page.reload({ waitUntil: "commit" });
              await page.waitForFunction(
                () => document.readyState !== "loading" && document.querySelector("main")
              );
              initial = await page.evaluate(measure);
              const preview = page.locator(".land .impression");
              if (await preview.count()) {
                const painted = await preview.evaluate((canvas) => {
                  const { width: w, height } = canvas;
                  const { data } = canvas.getContext("2d").getImageData(0, 0, w, height);
                  return canvas.checkVisibility() && data.some((value, i) => i % 4 === 3 && value);
                });
                assert.ok(painted, "Landscape before module load on " + path);
              }
              if (path === "/") {
                const controls = await page
                  .locator(".pen-arrow, .place .icon")
                  .evaluateAll((icons) => icons.map((icon) => getComputedStyle(icon).visibility));
                assert.deepEqual(controls, Array(4).fill("visible"));
              }
            } finally {
              resume();
            }
            await page.waitForLoadState("load");
            await page.unroute("**/_astro/*.js", hold);
            if (await page.locator(".land").count()) {
              await page.locator(".land[data-ready]").waitFor();
              await page.locator(".impression").waitFor({ state: "hidden" });
            }
            await page.evaluate(
              () =>
                new Promise((done) =>
                  requestAnimationFrame(() => requestAnimationFrame(() => done()))
                )
            );
            assert.deepEqual(await page.evaluate(measure), initial, width + "px " + path);
            assert.deepEqual(await page.evaluate(() => window.entries), [], path);
          }
          /* oxlint-enable no-await-in-loop */
          await page.goto(host + post);
          const position = await page.evaluate(() => {
            scrollTo(0, document.documentElement.scrollHeight * 0.45);
            return scrollY;
          });
          assert.ok(position > 0);
          await page.reload();
          await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => done())));
          assert.equal(await page.evaluate(() => scrollY), position);
        })
      );
    });

    await suite.test(
      "The N5 sky covers the page and the ridge has room below the controls",
      async (t) => {
        await Promise.all(
          [
            [320, 568],
            [360, 800],
            [375, 667],
            [393, 720],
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
                right: box(".land").right,
                sky: Math.round(box(".sky canvas").height),
                page: document.documentElement.scrollHeight,
                clearance: box(".actor").top - box(".place").bottom,
                belowStory: box(".rail").top >= box(".read").bottom,
                storyWidth: box(".lead").width,
                fieldWidth: box(".field").width,
                aligned: [...document.querySelectorAll(".frame")].every((frame, i, frames) => {
                  const rect = frame.getBoundingClientRect();
                  const previous = frames[i - 1]?.getBoundingClientRect();
                  return (
                    rect.height >= 44 &&
                    (!previous ||
                      (innerWidth <= 768
                        ? rect.top === previous.top && rect.left >= previous.right
                        : rect.left === previous.left && rect.top >= previous.bottom))
                  );
                }),
                orientation: document.querySelector(".rail").getAttribute("aria-orientation"),
              };
            });
            assert.equal(layout.right, width, "landscape edge at " + width);
            assert.equal(layout.sky, height, "sky height at " + width);
            assert.equal(layout.page, height, "page height at " + width);
            assert.ok(layout.clearance > 0, "walker below controls at " + width);
            assert.ok(layout.aligned, "photo targets at " + width);
            assert.equal(layout.orientation, width <= 768 ? "horizontal" : "vertical");
            if (width <= 768) {
              assert.ok(layout.belowStory);
              assert.equal(layout.storyWidth, layout.fieldWidth);
            }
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

    await suite.test("The reader carries the selected waterline", async (t) => {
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
    });

    await suite.test(
      "About interests change the landscape character without adding a figure to the heading",
      async (t) => {
        const page = await visit(browser, t);
        await page.goto(host + "/about/");
        const land = page.locator(".land");
        const choose = async (name, part) => {
          const button = page.locator('[data-interest="' + name + '"]');
          await button.click();
          assert.equal(await button.getAttribute("aria-pressed"), "true");
          assert.doesNotMatch(
            await button.evaluate((el) => getComputedStyle(el).textDecorationLine),
            /underline/
          );
          assert.equal(await page.locator('[data-interest][aria-pressed="true"]').count(), 1);
          assert.equal(await land.getAttribute("data-character"), name);
          assert.equal(await page.locator(".intro .figure").count(), 0);
          assert.equal(await land.locator(".pose " + part).count(), 1);
        };
        await page.locator(".land[data-ready]").waitFor();
        const intro = page.locator(".intro > p");
        assert.match(await intro.innerText(), /applied AI\.\s+I\s+use nvim btw,\s+run marathons/);
        assert.deepEqual(
          await intro
            .locator("button")
            .evaluateAll((buttons) =>
              buttons.map((button) => [
                button.innerText.trim(),
                getComputedStyle(button).textDecorationLine,
              ])
            ),
          [
            ["use nvim btw,", "underline line-through"],
            ["run marathons", "underline"],
            ["enjoy photography", "underline"],
            ["love traveling", "none"],
            ["read technical books", "none"],
          ]
        );
        const code = intro.locator('[data-interest="code"]');
        const color = (el) => getComputedStyle(el).color;
        const ink = await intro.evaluate(color);
        assert.equal(await code.evaluate(color), ink);
        await code.hover();
        await page.waitForFunction(() => {
          const link = document.querySelector('[data-interest="code"]');
          return getComputedStyle(link).color !== getComputedStyle(link.parentElement).color;
        });
        await choose("code", ".laptop");
        await page.mouse.move(0, 0);
        assert.notEqual(await code.evaluate(color), ink);
        await choose("run", ".front");
        await choose("photo", ".scope");
        await choose("walk", ".pack");
        await choose("read", ".book");
        await land.locator(".actor").click();
        assert.equal(
          await page.locator("[data-interest=walk]").getAttribute("aria-pressed"),
          "true"
        );
        await page.locator("[data-interest=read]").press("Enter");
        assert.equal(await land.getAttribute("data-character"), "read");
        assert.equal(await land.getAttribute("data-paused"), "true");
      }
    );

    await suite.test(
      "The name cycles characters only on the homepage and nav stays unlined",
      async (t) => {
        const page = await visit(browser, t);
        await page.goto(host + "/");
        const brand = page.locator(".brand");
        const land = page.locator(".land[data-ready]");
        await land.waitFor();
        await brand.click();
        assert.equal(await land.getAttribute("data-character"), "photo");
        await brand.press("Enter");
        assert.equal(await land.getAttribute("data-character"), "run");
        assert.equal(page.url(), host + "/");
        await page.locator('.mast a[href="/about/"]').click();
        await page.waitForURL(host + "/about/");
        assert.equal(await brand.getAttribute("href"), "/");
        await page.locator('.mast a[href="/blog/"]').hover();
        const lines = await page
          .locator(".mast nav a")
          .evaluateAll((links) => links.map((link) => getComputedStyle(link).textDecorationLine));
        assert.deepEqual(lines, ["none", "none", "none"]);
        await brand.click();
        await page.waitForURL(host + "/");
      }
    );

    await suite.test(
      "Essay arrows animate inside a fixed box and honor reduced motion",
      async (t) => {
        const page = await visit(browser, t, { width: 1200, reducedMotion: "no-preference" });
        async function checkArrow(path) {
          await page.goto(host + path);
          await settleType(page);
          const arrow = page.locator(".pen-arrow").first();
          const active = () => arrow.evaluate((el) => el.getAnimations({ subtree: true }).length);
          await arrow.hover();
          assert.ok((await active()) > 0);
          const size = await arrow.evaluate((el) => [el.clientWidth, el.clientHeight]);
          await page.emulateMedia({ reducedMotion: "reduce" });
          assert.equal(await active(), 0);
          assert.deepEqual(await arrow.evaluate((el) => [el.clientWidth, el.clientHeight]), size);
          await page.emulateMedia({ reducedMotion: "no-preference" });
        }
        await checkArrow("/");
        await checkArrow("/blog/");
      }
    );

    await suite.test(
      "Hover leaves icons still and selected photos have no underline",
      async (t) => {
        const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
        const checkIcon = async (selector) => {
          const icon = page.locator(selector).first();
          await icon.hover();
          const moving = await icon.evaluate((el) =>
            el
              .getAnimations()
              .some((animation) =>
                animation.effect
                  .getKeyframes()
                  .some((frame) =>
                    ["translate", "transform", "rotate", "scale"].some((key) => key in frame)
                  )
              )
          );
          assert.equal(moving, false, selector);
        };
        const decoration = (el) => getComputedStyle(el).textDecorationLine;
        await page.goto(host + "/");
        assert.equal(
          await page.locator('.frame[aria-pressed="true"] span').evaluate(decoration),
          "none"
        );
        await checkIcon(".arrows .back");
        await checkIcon(".read .pen-arrow");
        await page.goto(host + "/blog/");
        await checkIcon(".posts .forward");
        await checkIcon(".formats .download");
        assert.equal(await page.locator(".formats button").first().evaluate(decoration), "none");
        assert.equal(await page.locator(".formats a").first().evaluate(decoration), "underline");
        await page.goto(host + "/photos/on-the-ridge/");
        assert.equal(
          await page.locator(".photo-index a[aria-current]").evaluate(decoration),
          "none"
        );
      }
    );

    await suite.test("Photo credits animate in place and respect motion settings", async (t) => {
      const page = await visit(browser, t, { reducedMotion: "no-preference" });
      async function checkCredit(path) {
        await page.goto(host + path);
        const button = page.locator(".credit button");
        await button.scrollIntoViewIfNeeded();
        const pose = () => button.locator(".nod").getAttribute("transform");
        if (path !== "/photos/") {
          assert.equal(await button.getAttribute("aria-label"), "Play photographer animation");
          assert.equal(await pose(), null);
          await button.click();
        }
        const position = await button.boundingBox();
        const initial = await pose();
        await page.waitForFunction(
          (before) => document.querySelector(".credit .nod").getAttribute("transform") !== before,
          initial
        );
        await button.click();
        const paused = await pose();
        await page.evaluate(() => new Promise((done) => setTimeout(done, 120)));
        assert.equal(await pose(), paused);
        assert.deepEqual(await button.boundingBox(), position);
      }
      await checkCredit("/photos/");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await checkCredit("/photos/on-the-ridge/");
    });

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
        assert.ok(await page.locator(".way .formats").isVisible());
        assert.ok(await page.locator("article").evaluate((el) => el.offsetWidth > 680));
        const positions = () =>
          page.locator(".way .article-links :is(a, button)").evaluateAll((items) =>
            items.map((item) => {
              const { x, y } = item.getBoundingClientRect();
              return [x, y];
            })
          );
        const initial = await positions();
        assert.ok(initial.length >= 6);
        assert.ok(
          initial.every(([x, y], i) => x === initial[0][0] && (!i || y > initial[i - 1][1]))
        );
        async function checkSection(id) {
          await page.locator("#" + id).evaluate((heading) => heading.scrollIntoView());
          await page
            .locator(`.outline a[aria-current="location"][href="#${id}"]`)
            .waitFor({ state: "attached" });
        }
        const first = page.locator('.fold[aria-controls="sub-being-a-sdet"]');
        const second = page.locator('.fold[aria-controls="sub-coming-back"]');
        await checkSection("reduce-friction");
        assert.equal(
          await page
            .locator('.outline a[aria-current][href="#reduce-friction"]')
            .first()
            .evaluate((el) => getComputedStyle(el).textDecorationLine),
          "none"
        );
        assert.equal(await first.getAttribute("aria-expanded"), "true");
        await checkSection("coming-back");
        assert.equal(await first.getAttribute("aria-expanded"), "false");
        assert.equal(await second.getAttribute("aria-expanded"), "true");
        await checkSection("being-a-sdet");
        assert.equal(await first.getAttribute("aria-expanded"), "true");
        assert.equal(await second.getAttribute("aria-expanded"), "false");
        assert.deepEqual(await positions(), initial);
        await page.setViewportSize({ width: 1180, height: 480 });
        assert.ok(await page.locator(".outline-home").evaluate((el) => el.clientHeight >= 96));
        assert.ok(
          await page
            .locator(".meter")
            .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight)
        );
        await page.setViewportSize({ width: 1080, height: 720 });
        assert.ok(await page.locator(".after .article-links").isVisible());
        await checkSection("being-a-sdet");
        await checkSection("have-meaningful-error-messages");
      }
    );

    await suite.test("Article footer aligns one row or two mobile columns", async (t) => {
      const page = await visit(browser, t, { width: 851 });
      await page.goto(host + post);
      await page.evaluate(() => document.fonts.ready);
      const positions = (selector) =>
        page.locator(".after " + selector).evaluateAll((items) =>
          items.map((item) => {
            const { x, y } = item.getBoundingClientRect();
            return { x, y };
          })
        );
      const row = await positions(".article-links :is(a, button)");
      assert.ok(row.length >= 6 && row.every(({ y }) => y === row[0].y));
      async function checkColumns(width) {
        await page.setViewportSize({ width, height: 720 });
        await settleType(page);
        const formats = await positions(".formats :is(a, button)");
        const links = await positions("nav a");
        assert.equal(formats[0].y, links[0].y);
        assert.ok(formats[0].x < links[0].x);
        for (const column of [formats, links]) {
          assert.ok(
            column.every(({ x, y }, i) => x === column[0].x && (!i || y > column[i - 1].y))
          );
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await checkColumns(390);
      await checkColumns(320);
    });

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
      "Writing fits its columns and both expanded scenes clear the copy",
      async (t) => {
        const page = await visit(browser, t);
        // Every measurement uses the same viewport and page.
        /* oxlint-disable no-await-in-loop */
        for (const width of [390, 769, 1536, 1920]) {
          await page.setViewportSize({ width, height: width > 1500 ? 1080 : 844 });
          for (const path of ["/blog/", "/about/"]) {
            await page.goto(host + path);
            await page.locator(".land[data-ready]").waitFor();
            await settleType(page);
            const layout = await page.evaluate(() => {
              const rect = (selector) => document.querySelector(selector).getBoundingClientRect();
              const title = document.querySelector(".archive-title h1");
              const fits = (el, lines) =>
                el.scrollWidth <= el.clientWidth + 1 &&
                el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) * lines + 1;
              return {
                clear: rect(".actor").top >= rect(".field").bottom,
                expanded: rect(".actor").width > innerWidth * 0.073,
                titles: !title || (fits(title, 1) && fits(document.querySelector(".posts h2"), 2)),
              };
            });
            assert.deepEqual(layout, { clear: true, expanded: true, titles: true }, path + width);
          }
        }
        /* oxlint-enable no-await-in-loop */
      }
    );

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
        await page.getByRole("button", { name: "Copied", exact: true }).waitFor();
        await page.getByRole("button", { name: "Copy Markdown" }).waitFor();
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
        assert.ok(await page.locator('.after .formats a[type="application/pdf"]').isVisible());
        assert.equal(await page.locator('.formats a[type="text/markdown"]').count(), 0);
        await page.goto(host + "/");
        await page.locator('[data-place="steam"]').click();
        await page.locator("#steam:target").waitFor();
        assert.equal(await page.locator(".album figure:visible").count(), 8);
      }
    );

    await suite.test(
      "Portrait switches prepare adjacent photos and accept rapid input",
      async (t) => {
        const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
        const gate = Promise.withResolvers();
        await page.route("**/04_06.webp", async (route) => {
          await gate.promise;
          await route.fallback();
        });
        try {
          await page.goto(host + "/photos/coast-and-city/#frame-04-04");
          await page.waitForFunction(() =>
            ["03", "04", "05"].every(
              (id) => document.querySelector("#frame-04-" + id + " img").naturalWidth > 0
            )
          );
          // Navigate again as soon as the portrait starts fading away.
          await page.evaluate(() => {
            const next = document.querySelector(".pager a:last-child");
            const portrait = document.querySelector("#frame-04-04");
            const observer = new MutationObserver(() => {
              if (!portrait.hasAttribute("data-outgoing")) return;
              observer.disconnect();
              next.click();
            });
            observer.observe(portrait, { attributeFilter: ["data-outgoing"] });
            next.click();
          });
          await page.waitForURL("**/#frame-04-06");
          await page.keyboard.press("ArrowRight");
          await page.locator("#frame-04-07:not([hidden])").waitFor();
        } finally {
          gate.resolve();
        }
        await page.locator("[data-outgoing]").waitFor({ state: "detached" });
        assert.equal(
          await page.locator(".album figure:not([hidden])").getAttribute("id"),
          "frame-04-07"
        );
        assert.equal(await page.locator(".album [inert]").count(), 0);
      }
    );

    await suite.test("Photo labels and actions stay anchored throughout the fade", async (t) => {
      const page = await visit(browser, t, { width: 320, reducedMotion: "no-preference" });
      await page.goto(host + "/photos/on-the-ridge/");
      await page.locator(".photo-index a[aria-current]").waitFor();
      await settleType(page);
      const positions = await page.evaluate(async () => {
        const sample = () => {
          const caption = document.querySelector(".album figure:not([hidden]) figcaption");
          return ["strong", "p", ".save"].flatMap((selector) => {
            const { x, y, width } = caption.querySelector(selector).getBoundingClientRect();
            return [x, y, width];
          });
        };
        // The next photo has no Instagram link. Check the transition itself
        // as well as the positions before and after the image decodes.
        const frames = new Set([JSON.stringify(sample())]);
        document.querySelector(".pager a:last-child").click();
        const deadline = performance.now() + 5000;
        do {
          // Sample consecutive animation frames in order.
          // oxlint-disable-next-line no-await-in-loop
          await new Promise(requestAnimationFrame);
          frames.add(JSON.stringify(sample()));
          if (performance.now() > deadline) throw new Error("Photo did not settle");
        } while (
          document.querySelector("#saxer").hidden ||
          document.querySelector("[data-outgoing]")
        );
        return [...frames];
      });
      assert.equal(positions.length, 1, JSON.stringify(positions));
    });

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
        await page.locator("#frame-04-04:not([hidden])").waitFor();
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
