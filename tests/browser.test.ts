declare global {
  interface Window {
    find(text: string): boolean;
    axe: typeof import("axe-core");
    gaps: number[];
    unstyled: boolean;
    removals: string[];
    swaps: (string | boolean | number)[][];
    initialLand: HTMLElement;
    initialSky: HTMLCanvasElement;
    skyShifts: number[];
    blend: number[][];
    printSaved: boolean;
    ridgeFrames: { ink: number; opacity: number; bottom: number; inkBottom: number }[];
    previewFlashed: boolean;
    firstInk: boolean[];
    entries: string[];
    pageAnimations: string[];
    ridgeOpened: boolean;
    paletteGaps: (string | undefined)[][];
    copyCount: number;
    copied: string;
  }
}
import type { Page } from "playwright-core";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { chromium, webkit } from "playwright-core";
import { fullTabKey, host, post, root, serveBuild, settleType } from "./built-site.ts";

const axe = createRequire(import.meta.url).resolve("axe-core/axe.min.js");

async function visit(
  browser: import("playwright-core").Browser,
  t: import("node:test").TestContext,
  {
    width = 390,
    deviceScaleFactor = 1,
    script = true,
    reducedMotion = "reduce",
    phone = false,
  }: {
    width?: number;
    deviceScaleFactor?: number;
    script?: boolean;
    reducedMotion?: "reduce" | "no-preference";
    phone?: boolean;
  } = {}
) {
  const page = await browser.newPage({
    ...(phone && { isMobile: true, hasTouch: true, screen: { width: 393, height: 852 } }),
    viewport: { width, height: phone ? 695 : width < 360 ? 568 : 844 },
    deviceScaleFactor,
    javaScriptEnabled: script,
    colorScheme: width < 800 ? "dark" : "light",
    reducedMotion,
  });
  if (phone) {
    // Playwright's desktop WebKit lacks the iOS-only CSS feature.
    await page.addInitScript(() => {
      const supports = CSS.supports.bind(CSS);
      CSS.supports = (property: string, value?: string) =>
        property === "-webkit-touch-callout" ||
        (value === undefined ? supports(property) : supports(property, value));
    });
  }
  page.setDefaultTimeout(7500);
  const errors = await serveBuild(page);
  t.after(async () => {
    await page.close();
    assert.deepEqual(errors, []);
  });
  return page;
}

// A parser-blocking resource lets us check the actual partial layout even
// on a fast local build. Always resume parsing, including on assertion failure.
async function interruptHTML<T>(
  page: Page,
  path: string,
  before: string,
  inspect: () => Promise<T>
) {
  const pause = Promise.withResolvers<void>();
  const document = readFileSync(resolve(root, "." + path, "index.html"), "utf8");
  assert.ok(document.includes(before));
  const body = document.replace(before, '<script src="/next-chunk.js"></script>' + before);
  await page.route(host + path, (route) => route.fulfill({ contentType: "text/html", body }));
  await page.route("**/next-chunk.js", async (route) => {
    await pause.promise;
    await route.fulfill({ contentType: "text/javascript", body: "" });
  });
  try {
    await page.goto(host + path, { waitUntil: "commit" });
    return await inspect();
  } finally {
    pause.resolve();
  }
}

for (const engine of [chromium, webkit]) {
  test(engine.name(), async (suite) => {
    const browser = await engine.launch();
    suite.after(() => browser.close());

    await suite.test(
      "Native wrapping preserves Find, selection, links and print reflow",
      async (t) => {
        const page = await visit(browser, t);
        const fonts: string[] = [];
        page.on("request", (request) => {
          const path = new URL(request.url()).pathname;
          if (path.endsWith(".woff2")) fonts.push(path);
        });
        await page.goto(host + post);
        await settleType(page);
        // The nested list marker must not trigger a full fallback font.
        const mono = await page.locator('link[as="font"]').getAttribute("href");
        assert.deepEqual(fonts, [mono]);
        const original = readFileSync(resolve(root, "." + post, "index.html"), "utf8");
        const text = await page.evaluate((html) => {
          const source = new DOMParser().parseFromString(html, "text/html");
          const prose = document.querySelector<HTMLElement>(".prose")!;
          if (prose.textContent !== source.querySelector<HTMLElement>(".prose")!.textContent)
            return;
          const p = prose.querySelector("p")!;
          if (p.children.length || p.clientHeight <= parseFloat(getComputedStyle(p).lineHeight))
            return;
          const phrase = p.textContent;
          const selection = getSelection()!;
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
        assert.equal(await page.evaluate(() => getSelection()!.toString()), text);
        await page.evaluate(() => getSelection()!.removeAllRanges());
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
      const checkPage = async (path: string, selector?: string) => {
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
      const controls = (await page.locator(".place").boundingBox())!;
      const previews = (await page.locator(".rail").boundingBox())!;
      assert.ok(controls.y >= previews.y + previews.height);
    });

    await suite.test(
      "Photographs remain in their layout during navigation and a slow frame change",
      async (t) => {
        const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
        await page.goto(host + "/");
        const transitionName = (el: HTMLElement) => getComputedStyle(el).viewTransitionName;
        assert.equal(
          await page.locator(".frame[aria-pressed=true] img").evaluate(transitionName),
          "none"
        );
        const gate = Promise.withResolvers<void>();
        await page.route("**/photos/saxer-small.webp", async (route) => {
          await gate.promise;
          await route.fallback();
        });
        try {
          await page.locator(".landscape-photo").click();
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
        const checkSize = async (width: number, height: number) => {
          await page.setViewportSize({ width, height });
          await page.waitForFunction(
            () =>
              document.querySelector<HTMLCanvasElement>(".sky canvas")!.getBoundingClientRect()
                .height === document.documentElement.scrollHeight
          );
          await settleType(page);
          const layout = await page.evaluate(() => {
            const viewport = document.documentElement;
            const before = document.querySelector<HTMLElement>(".mast")!.getBoundingClientRect();
            viewport.style.overflowY = "scroll";
            const after = document.querySelector<HTMLElement>(".mast")!.getBoundingClientRect();
            viewport.style.removeProperty("overflow-y");
            return [
              viewport.scrollWidth - innerWidth,
              document.querySelector<HTMLElement>(".land")!.getBoundingClientRect().right -
                innerWidth,
              after.x - before.x,
              after.width - before.width,
            ];
          });
          assert.deepEqual(layout, [0, 0, 0, 0], width + "px");
          const companies = page.locator("#experience > li");
          assert.equal(await companies.first().locator("h3").count(), 1);
          assert.equal(await companies.first().locator("h4").count(), 2);
          const columns = await companies
            .locator("h4")
            .evaluateAll((roles) =>
              roles.map((role) => [
                role.getBoundingClientRect().left,
                role.querySelector("span")!.getBoundingClientRect().right,
              ])
            );
          assert.equal(columns.length, await companies.locator("p").count());
          for (const column of columns) assert.deepEqual(column, columns[0]);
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
            async function compare(path: string) {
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
            const ink = (el: HTMLElement) => getComputedStyle(el).filter;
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
        const land = document.querySelector<HTMLElement>(".land")!;
        function sample() {
          const canvas = land.querySelector<HTMLCanvasElement>(".print canvas")!;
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
        () =>
          window.gaps.length &&
          !document.querySelector<HTMLCanvasElement>(".print canvas")!.style.height
      );
      assert.ok(await page.evaluate(() => window.gaps.every((gap) => Math.abs(gap) < 1)));
    });

    await suite.test(
      "Every mobile page paints a styled surface to both screen edges",
      async (t) => {
        const page = await visit(browser, t, { width: 393, phone: true });
        const sitemap = readFileSync(resolve(root, "sitemap.xml"), "utf8");
        const paths = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(
          ([, url]) => new URL(url).pathname
        );
        await page.addInitScript(() => {
          window.unstyled = false;
          function sample() {
            const main = document.querySelector("main")!;
            if (main && !getComputedStyle(main).getPropertyValue("--paper")) window.unstyled = true;
            requestAnimationFrame(sample);
          }
          requestAnimationFrame(sample);
        });
        // Follow each navigation in one tab so WebKit can reuse styles and fonts.
        /* oxlint-disable no-await-in-loop */
        for (const path of [...paths, "/404.html"]) {
          await page.goto(host + path);
          await page.addStyleTag({ content: "body { --safe-top: 59px; --safe-bottom: 34px }" });
          await page.evaluate(() => window.dispatchEvent(new Event("resize")));
          await settleType(page);
          const metrics = await page.evaluate(() => {
            const body = document.body;
            const header = document.querySelector<HTMLElement>(".mast, .topline")!;
            const surface = document.querySelector<HTMLElement>(".land") || body;
            return {
              flash: window.unstyled,
              top:
                getComputedStyle(body).backgroundColor ===
                getComputedStyle(document.documentElement).backgroundColor,
              bottom: surface.getBoundingClientRect().bottom + scrollY >= screen.height - 59 - 1,
              inset: parseFloat(getComputedStyle(header).paddingTop) >= 59,
              width: document.documentElement.scrollWidth <= innerWidth + 1,
            };
          });
          assert.deepEqual(
            metrics,
            { flash: false, top: true, bottom: true, inset: true, width: true },
            path
          );
        }
        /* oxlint-enable no-await-in-loop */
      }
    );

    await suite.test(
      "Warm landscapes skip the preview even when Safari starts modules late",
      async (t) => {
        const page = await visit(browser, t, { width: 393, phone: true });
        const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
        let slow = false;
        await page.route("**/_astro/*.js", async (route) => {
          if (slow) await wait(300);
          await route.fallback();
        });
        /* oxlint-disable no-await-in-loop */
        for (const path of ["/", "/blog/", "/about/", "/404.html"]) {
          slow = false;
          await page.goto(host + path);
          await page.locator(".land[data-ready]").waitFor();
          slow = true;
          await page.reload();
          await page.locator(".land[data-ready]").waitFor();
          assert.equal(await page.locator(".land[data-preview]").count(), 0, path);
        }
        /* oxlint-enable no-await-in-loop */
      }
    );

    await suite.test(
      "Phone navigation keeps the scrolling body and artwork attached",
      async (t) => {
        const page = await visit(browser, t, {
          width: 393,
          phone: true,
          reducedMotion: "no-preference",
        });
        await page.goto(host + "/?scene=saxer");
        await page.locator(".land[data-ready]:not([data-boot])").waitFor();
        // A linked sheet must still style the old field after the head swap.
        await page.route("**/transition.css", (route) =>
          route.fulfill({ contentType: "text/css", body: ".field { --linked-style: loaded }" })
        );
        await page.addStyleTag({ url: host + "/transition.css" });
        await page.evaluate(() => {
          const body = document.body;
          const land = document.querySelector<HTMLElement>(".land")!;
          window.removals = [];
          new MutationObserver((records) => {
            for (const record of records) {
              for (const node of record.removedNodes) {
                if (node instanceof Element && (node === body || node === land))
                  window.removals.push(node.className);
              }
            }
          }).observe(document.documentElement, { subtree: true, childList: true });
          window.swaps = [];
          let outgoing: Element;
          document.addEventListener("astro:before-swap", () => {
            outgoing = document.querySelector<HTMLElement>("body > .field")!;
          });
          document.addEventListener("astro:after-swap", () => {
            window.swaps.push([
              document.body.className,
              document.body === body,
              land.querySelector<HTMLCanvasElement>(".print canvas")!.getBoundingClientRect()
                .bottom > innerHeight,
              !!document.querySelector<HTMLElement>(".leaving-page[inert]"),
              getComputedStyle(outgoing.querySelector<HTMLElement>(".mast")!).visibility,
              getComputedStyle(document.querySelector<HTMLElement>("body > .field .mast")!).display,
              getComputedStyle(outgoing).getPropertyValue("--linked-style").trim(),
            ]);
          });
        });
        const navigate = async (path: string, back = false) => {
          if (back) await page.goBack();
          else await page.click(`body > .field .mast a[href="${path}"]`);
          await page.waitForURL((url) => url.pathname === path);
          await page.waitForFunction(
            () =>
              !document.querySelector<HTMLElement>(".leaving-page, [data-land-morph]") &&
              document.querySelector<HTMLElement>(".sky")?.children.length === 1
          );
        };
        await navigate("/blog/");
        await navigate("/about/");
        assert.equal(await page.locator("#reading-prop").count(), 1);
        await navigate("/");
        assert.equal(await page.locator("#reading-prop").count(), 0);
        await navigate("/about/", true);
        assert.deepEqual(await page.evaluate(() => window.removals), []);
        assert.deepEqual(
          await page.evaluate(() => window.swaps),
          ["archive", "profile", "cover", "profile"].map((name, i) => [
            name,
            true,
            true,
            true,
            "hidden",
            "flex",
            i === 0 ? "loaded" : "",
          ])
        );
        await page.click(".tone");
        await page.locator('html[data-theme="light"]:not([data-switching])').waitFor();
      }
    );

    await suite.test("Landscape morphs persist across Home, About and Writing", async (t) => {
      const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
      await page.goto(host + "/?scene=saxer");
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      await page.evaluate(() => {
        window.initialLand = document.querySelector<HTMLElement>(".land")!;
        window.initialSky = document.querySelector<HTMLCanvasElement>(".sky canvas")!;
        window.skyShifts = [];
        if (PerformanceObserver.supportedEntryTypes.includes("layout-shift")) {
          const sky = document.querySelector<HTMLElement>(".sky")!;
          new PerformanceObserver((list) => {
            for (const entry of list.getEntries() as (PerformanceEntry & {
              sources: { node: Node | null }[];
              value: number;
            })[]) {
              if (entry.sources.some(({ node }) => sky.contains(node))) {
                window.skyShifts.push(entry.value);
              }
            }
          }).observe({ type: "layout-shift" });
        }
      });

      await page.click('.mast a[href="/about/"]');
      await page.waitForURL(host + "/about/");
      await page.waitForFunction(
        () =>
          document.body.classList.contains("profile") &&
          !document.documentElement.hasAttribute("data-land-morph") &&
          !document.querySelector<HTMLCanvasElement>(".print canvas")?.style.height &&
          document.querySelector<HTMLElement>(".sky")?.children.length === 1
      );
      assert.deepEqual(
        await page.evaluate(() => ({
          sameNode: document.querySelector<HTMLElement>(".land") === window.initialLand,
          boot: document.querySelector<HTMLElement>(".land")!.hasAttribute("data-boot"),
          art: document.querySelector<HTMLElement>(".land")!.dataset.art,
          character: document.querySelector<HTMLElement>(".land")!.dataset.character,
        })),
        { sameNode: true, boot: false, art: "saxer", character: "walk" }
      );

      await page.click('.mast a[href="/blog/"]');
      await page.waitForURL(host + "/blog/");
      await page.waitForFunction(
        () =>
          document.body.classList.contains("archive") &&
          document.querySelector<HTMLElement>(".land")?.dataset.character === "code" &&
          !document.documentElement.hasAttribute("data-land-morph") &&
          !document.querySelector<HTMLCanvasElement>(".print canvas")?.style.height &&
          document.querySelector<HTMLElement>(".sky")?.children.length === 1
      );
      assert.deepEqual(
        await page.evaluate(() => ({
          sameNode: document.querySelector<HTMLElement>(".land") === window.initialLand,
          art: document.querySelector<HTMLElement>(".land")!.dataset.art,
          character: document.querySelector<HTMLElement>(".land")!.dataset.character,
        })),
        { sameNode: true, art: "saxer", character: "code" }
      );
      assert.equal(await page.locator("html").getAttribute("data-scene"), "saxer");

      await page.click(".mast a.brand");
      await page.waitForURL(host + "/");
      await page.waitForFunction(
        () =>
          document.body.classList.contains("cover") &&
          document.querySelector<HTMLElement>(".land")?.dataset.character === "walk" &&
          !document.documentElement.hasAttribute("data-land-morph") &&
          !document.querySelector<HTMLCanvasElement>(".print canvas")?.style.height &&
          document.querySelector<HTMLElement>(".sky")?.children.length === 1
      );
      assert.deepEqual(
        await page.evaluate(() => ({
          sameNode: document.querySelector<HTMLElement>(".land") === window.initialLand,
          sameSky: document.querySelector<HTMLCanvasElement>(".sky canvas") === window.initialSky,
          hasRail: Boolean(document.querySelector<HTMLElement>(".rail")!),
          art: document.querySelector<HTMLElement>(".land")!.dataset.art,
          pressed: document.querySelector<HTMLElement>(".frame[aria-pressed=true]")?.dataset.place,
          character: document.querySelector<HTMLElement>(".land")!.dataset.character,
        })),
        {
          sameNode: true,
          sameSky: true,
          hasRail: true,
          art: "saxer",
          pressed: "saxer",
          character: "walk",
        }
      );
      const traverse = async (direction: "back" | "forward", path: string, character: string) => {
        await page.evaluate((method) => history[method](), direction);
        await page.waitForURL(host + path);
        await page.waitForFunction(
          (role) =>
            window.initialLand.dataset.character === role &&
            !document.documentElement.hasAttribute("data-land-morph") &&
            !document.querySelector<HTMLElement>(".outgoing") &&
            document.querySelector<HTMLElement>(".sky")?.children.length === 1,
          character
        );
      };
      await traverse("back", "/blog/", "code");
      await traverse("forward", "/", "walk");
      assert.deepEqual(await page.evaluate(() => window.skyShifts), []);
    });

    await suite.test("The footer blends a delayed landscape into the page", async (t) => {
      const page = await visit(browser, t, { reducedMotion: "no-preference" });
      await page.goto(host + "/photos/");
      const gate = Promise.withResolvers<void>();
      await page.route("**/scenes/cottage.png", async (route) => {
        await gate.promise;
        await route.fallback();
      });
      await page.addInitScript(() => {
        window.blend = [];
        document.addEventListener("animationstart", (event) => {
          if (
            event.animationName !== "develop-scene" ||
            !(event.target as Element).matches(".plate")
          )
            return;
          const sample = () => {
            const opacity = (selector: string) =>
              Number(getComputedStyle(document.querySelector<HTMLElement>(selector)!).opacity);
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
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      // Saving the image layers is asynchronous and can finish after the animation.
      await page.waitForFunction(() => {
        if (window.printSaved) return true;
        const open = indexedDB.open("landscape-cache");
        open.onsuccess = () => {
          const db = open.result;
          const count = db.transaction("prints").objectStore("prints").count();
          count.onsuccess = () => (window.printSaved = count.result > 0);
          db.close();
        };
        return false;
      });
      const readLayers = () =>
        page.evaluate(() => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 32;
          const ctx = canvas.getContext("2d")!;
          return [".sky canvas", ".print canvas"].map((selector) => {
            ctx.clearRect(0, 0, 32, 32);
            ctx.drawImage(document.querySelector<HTMLCanvasElement>(selector)!, 0, 0, 32, 32);
            return canvas.toDataURL();
          });
        });
      const original = await readLayers();
      await page.addInitScript(() => {
        window.ridgeFrames = [];
        window.previewFlashed = false;
        // Sample the painted layers so the assertion covers the actual blend
        // and placement, independently of how often the canvas is redrawn.
        function sample() {
          if (document.querySelector<HTMLElement>(".impression:not([hidden])"))
            window.previewFlashed = true;
          const opening = document.querySelector<HTMLCanvasElement>(".land[data-boot] .opening")!;
          if (opening) {
            const ink = document.querySelector<HTMLCanvasElement>(".print canvas:not(.opening)")!;
            if (!window.ridgeFrames.length) {
              const { width, height } = opening;
              const strip = document.createElement("canvas");
              strip.width = width;
              strip.height = 1;
              const ctx = strip.getContext("2d")!;
              ctx.drawImage(opening, 0, height - 2, width, 1, 0, 0, width, 1);
              const row = ctx.getImageData(0, 0, width, 1).data;
              window.firstInk = [0.1, 0.5, 0.9].map((fraction) => {
                const k = Math.floor(width * fraction) * 4;
                return row[k] === row[k + 1] && row[k] === row[k + 2] && row[k + 3] > 0;
              });
            }
            window.ridgeFrames.push({
              ink: Number(getComputedStyle(ink).opacity),
              opacity: Number(getComputedStyle(opening).opacity),
              bottom: opening.getBoundingClientRect().bottom,
              inkBottom: ink.getBoundingClientRect().bottom,
            });
          } else if (window.ridgeFrames.length) return;
          requestAnimationFrame(sample);
        }
        requestAnimationFrame(sample);
      });
      // The persisted layers can replay the full opening even when
      // neither original can be downloaded.
      const gate = Promise.withResolvers<void>();
      await page.route(/\/(photos|scenes)\/cottage(-small\.webp|\.png)$/, async (route) => {
        await gate.promise;
        await route.fallback();
      });
      try {
        await page.reload({ waitUntil: "commit" });
        await page.locator(".land[data-ready]:not([data-boot])").waitFor();
        assert.deepEqual(await readLayers(), original);
        assert.equal(await page.evaluate(() => window.previewFlashed), false);
      } finally {
        gate.resolve();
      }
      const bottom = await page
        .locator(".land")
        .evaluate((el) => el.getBoundingClientRect().bottom);
      const frames = await page.evaluate(() => window.ridgeFrames);
      assert.ok(frames.length > 1);
      assert.deepEqual(await page.evaluate(() => window.firstInk), [true, true, true]);
      assert.equal(frames[0].opacity, 1);
      assert.equal(frames[0].ink, 0);
      assert.ok(frames.some(({ ink }) => ink > 0 && ink < 1));
      assert.ok(frames.at(-1)!.ink > 0.9);
      assert.ok(frames.every(({ ink, opacity }) => Math.abs(ink + opacity - 1) < 0.001));
      assert.ok(
        frames.every(
          (frame) => Math.abs(frame.bottom - bottom) < 1 && Math.abs(frame.inkBottom - bottom) < 1
        )
      );
      const pose = await page.locator(".actor").evaluate((el) => el.style.transform);
      await page.waitForFunction(
        (initial) => document.querySelector<HTMLElement>(".actor")!.style.transform !== initial,
        pose
      );
      const sky = await page
        .locator(".outside")
        .evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
      await page.waitForFunction(
        (initial) => document.querySelector<HTMLCanvasElement>(".outside")!.toDataURL() !== initial,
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
            for (const match of (node as Text).data.matchAll(/\S+/gu)) {
              range.setStart(node, match.index);
              range.setEnd(node, match.index + match[0].length);
              const rect = range.getBoundingClientRect();
              words.push([match[0], Math.round(rect.x), Math.round(rect.y)]);
            }
          }
        }
        return { boxes, words };
      };
      // Each tab retains a landscape through repeated reloads. Release it
      // before measuring the next viewport to avoid competing rasterizers.
      for (const width of [390, 1440]) {
        // oxlint-disable-next-line no-await-in-loop
        await t.test(`${width}px`, async (viewport) => {
          const page = await visit(browser, viewport, { width, reducedMotion: "no-preference" });
          const scene = width === 390 ? "glacier" : "cottage";
          const originals: string[] = [];
          page.on("request", (request) => {
            const path = new URL(request.url()).pathname;
            if (/^\/(photos\/[^/]+-small\.webp|scenes\/[^/]+\.png)$/.test(path))
              originals.push(path);
          });
          let firstImpression;
          await page.addInitScript((saved) => {
            sessionStorage.setItem("reading-scene", saved);
            window.entries = [];
            document.addEventListener("animationstart", (event) => {
              if (["unfold", "chapter-in"].includes(event.animationName))
                window.entries.push((event.target as Element).className);
            });
          }, scene);
          // The same tab must finish each reload before visiting the next URL.
          /* oxlint-disable no-await-in-loop */
          for (const path of paths) {
            await page.goto(host + path);
            originals.length = 0;
            const { promise, resolve: resume } = Promise.withResolvers<void>();
            const hold = async (route: import("playwright-core").Route) => {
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
                await preview.waitFor();
                const impression = await preview.evaluate((canvas: HTMLCanvasElement) => {
                  const { width: w, height } = canvas;
                  const { data } = canvas.getContext("2d")!.getImageData(0, 0, w, height);
                  if (!canvas.checkVisibility() || !data.some((value, i) => i % 4 === 3 && value))
                    return null;
                  return canvas.toDataURL();
                });
                assert.ok(impression, "Landscape before module load on " + path);
                firstImpression ??= impression;
                assert.ok(impression === firstImpression, "Same saved landscape on " + path);
                assert.equal(await page.locator("html").getAttribute("data-scene"), scene);
                assert.deepEqual(originals, [], "Wait for the scene cache lookup on " + path);
              }
              if (path === "/") {
                const controls = await page
                  .locator(".pen-arrow, .place button .icon")
                  .evaluateAll((icons) => icons.map((icon) => getComputedStyle(icon).visibility));
                assert.deepEqual(controls, Array(3).fill("visible"));
              }
            } finally {
              resume();
            }
            await page.waitForLoadState("load");
            await page.unroute("**/_astro/*.js", hold);
            if (await page.locator(".land").count()) {
              await page.locator(`.land[data-ready][data-art="${scene}"]`).waitFor();
              await page.locator(".impression").waitFor({ state: "hidden" });
            }
            await page.evaluate(
              () =>
                new Promise<void>((done) =>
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
          await page.evaluate(
            () => new Promise<void>((done) => requestAnimationFrame(() => done()))
          );
          assert.equal(await page.evaluate(() => scrollY), position);
        });
      }
    });

    await suite.test(
      "The N5 sky covers the page and the ridge has room below the controls",
      async (t) => {
        for (const [width, height] of [
          [320, 568],
          [360, 800],
          [375, 667],
          [393, 720],
          [390, 844],
          [1280, 720],
          [1440, 900],
        ]) {
          // Release each page and its canvas worker before loading the next size.
          // oxlint-disable-next-line no-await-in-loop
          await t.test(`${width}×${height}`, async (viewport) => {
            const page = await visit(browser, viewport, { width });
            await page.setViewportSize({ width, height });
            await page.goto(host + "/");
            await page.locator(".land[data-ready] .sky canvas").waitFor();
            const layout = await page.evaluate(() => {
              const box = (selector: string) =>
                document.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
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
                orientation: document
                  .querySelector<HTMLElement>(".rail")!
                  .getAttribute("aria-orientation"),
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
          });
        }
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
                ...document
                  .getAnimations()
                  .map((animation) => (animation as CSSAnimation).animationName)
              );
            });
          });
          window.ridgeOpened = false;
          new MutationObserver(() => {
            if (document.querySelector<HTMLCanvasElement>(".land[data-boot] .opening"))
              window.ridgeOpened = true;
          }).observe(document, { subtree: true, childList: true });
        });
        await page.goto(host + "/");
        await page.waitForFunction(() => window.ridgeOpened);
        await page.locator(".land[data-running=true]").waitFor();
        const initial = await page.locator(".actor").evaluate((el) => el.style.transform);
        await page.waitForFunction(
          (before) => document.querySelector<HTMLElement>(".actor")!.style.transform !== before,
          initial
        );
        await page.locator("[data-place=steam]").click();
        await page.evaluate(() => {
          for (let i = 0; i < 10; i++)
            document.querySelector<HTMLButtonElement>(".arrows button:last-child")!.click();
        });
        assert.equal(await page.locator(".land").getAttribute("data-art"), "steam");
        await page.waitForFunction(
          () =>
            document.querySelector<HTMLCanvasElement>(".land[data-art=steam] .print canvas")?.style
              .height
        );
        await page.waitForFunction(
          () => !document.querySelector<HTMLCanvasElement>(".print canvas")!.style.height
        );
        const pixels = () =>
          page.locator(".outside").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
        const weather = await pixels();
        await page.waitForFunction(
          (previous) =>
            document.querySelector<HTMLCanvasElement>(".outside")!.toDataURL() !== previous,
          weather
        );
        await page.locator(".motion").click();
        const paused = await pixels();
        await page.evaluate(
          () =>
            new Promise<void>((done) =>
              requestAnimationFrame(() => requestAnimationFrame(() => done()))
            )
        );
        assert.ok((await pixels()) === paused);
        await page.locator(".motion").click();
        await page.locator(".landscape-photo").click();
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
            document.querySelector<HTMLElement>(".album figure:not([hidden])")!.id !== "steam" &&
            !document.querySelector<HTMLImageElement>(".album > img")
        );
      }
    );

    await suite.test(
      "The short phone roll reserves thumbnails that have not arrived yet",
      async (t) => {
        const page = await visit(browser, t, { width: 320 });
        const second = page.locator(".frame").nth(1);
        const initial = await interruptHTML(
          page,
          "/",
          '<a class="frame" style="--index:2"',
          async () => {
            await second.waitFor();
            return second.boundingBox();
          }
        );
        await page.locator(".arrows button:enabled").first().waitFor();
        await settleType(page);
        assert.deepEqual(await second.boundingBox(), initial);
      }
    );

    await suite.test("A restored thumbnail is in view before the toolbar loads", async (t) => {
      const page = await visit(browser, t, { width: 320 });
      const modules = Promise.withResolvers<void>();
      await page.route("**/_astro/*.js", async (route) => {
        await modules.promise;
        await route.fallback();
      });
      const selected = page.locator('.frame[data-place="glacier"][aria-pressed="true"]');
      let box;
      try {
        await page.goto(host + "/?scene=glacier", { waitUntil: "commit" });
        await selected.waitFor();
        box = await selected.boundingBox();
        assert.ok(box);
        assert.ok(box.x >= 0 && box.x + box.width <= 320);
      } finally {
        modules.resolve();
      }
      await page.locator(".arrows button:enabled").first().waitFor();
      assert.deepEqual(await selected.boundingBox(), box);
    });

    await suite.test(
      "Landscape arrows flank the mobile strip and sit below desktop thumbnails",
      async (t) => {
        async function checkArrows(width: number, direction: number) {
          const page = await visit(browser, t, { width });
          await page.goto(host + "/");
          const arrows = page.locator(".place button:enabled");
          await arrows.first().waitFor();
          assert.equal(await page.locator("#view").count(), 0);
          await settleType(page);
          const rail = (await page.locator(".rail").boundingBox())!;
          const left = (await arrows.first().boundingBox())!;
          const right = (await arrows.last().boundingBox())!;
          assert.equal(left.y, right.y);
          if (width <= 768) {
            assert.equal(left.x + left.width, rail.x);
            assert.equal(right.x, rail.x + rail.width);
            assert.ok(Math.abs(left.y + left.height / 2 - rail.y - rail.height / 2) < 1);
            await page.locator(".rail[data-after]:not([data-before])").waitFor();
          } else {
            assert.ok(left.y >= rail.y + rail.height);
          }
          assert.ok(Math.abs((left.x + right.x + right.width) / 2 - (rail.x + rail.width / 2)) < 1);
          const active = page.locator('.frame[aria-pressed="true"]');
          await arrows.nth(direction).click();
          const expected = direction === 1 ? "saxer" : "glacier";
          assert.equal(await active.getAttribute("data-place"), expected);
          if (width <= 768) {
            await page.locator(".rail[data-before]:not([data-after])").waitFor();
            const last = (await active.boundingBox())!;
            assert.ok(last.x >= rail.x && last.x + last.width <= right.x + 1);
            await page.locator(".rail").evaluate((el) => (el.scrollLeft = 65));
            await page.locator(".rail[data-before][data-after]").waitFor();
            assert.equal(await active.getAttribute("data-place"), expected);
            assert.deepEqual(await arrows.first().boundingBox(), left);
            assert.deepEqual(await arrows.last().boundingBox(), right);
          }
        }
        await checkArrows(1088, 1);
        await checkArrows(390, 0);
      }
    );

    await suite.test("The album title stays put while the pager arrives", async (t) => {
      await Promise.all(
        (
          [
            [320, '<span role="status"'],
            [390, '<div class="pager"'],
          ] as const
        ).map(async ([width, before]) => {
          const page = await visit(browser, t, { width });
          const title = page.locator(".photo-head h1");
          const initial = await interruptHTML(page, "/photos/coast-and-city/", before, async () => {
            await title.waitFor();
            return title.boundingBox();
          });
          await page.locator(".pager").waitFor();
          assert.deepEqual(await title.boundingBox(), initial, width + "px");
          // A change in the build's stylesheet order can let the larger
          // shared heading rule override the mobile album title.
          const size = await title.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
          assert.ok(Math.abs(size - 1.85 * 16) < 0.01, width + "px");
        })
      );
    });

    await suite.test(
      "A partially parsed album never paints its index above the photo",
      async (t) => {
        const page = await visit(browser, t);
        const index = page.locator(".photo-index");
        const firstPhoto = page.waitForRequest("**/photos/cottage-small.webp");
        await interruptHTML(page, "/photos/on-the-ridge/", '<div class="album"', async () => {
          await index.waitFor({ state: "attached" });
          assert.equal(await index.isVisible(), false);
          await firstPhoto;
        });
        await index.waitFor();
        const stage = (await page.locator(".album").boundingBox())!;
        assert.ok((await index.boundingBox())!.y >= stage.y + stage.height);
      }
    );

    await suite.test(
      "A linked photo loads before its neighbors and keeps its zoom box during a slow download",
      async (t) => {
        const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
        const previews: string[] = [];
        page.on("request", (request) => {
          const path = new URL(request.url()).pathname;
          if (path.endsWith("-small.webp")) previews.push(path);
        });
        const preview = Promise.withResolvers<void>();
        await page.route("**/photos/steam-small.webp", async (route) => {
          await preview.promise;
          await route.fallback();
        });
        const original = Promise.withResolvers<void>();
        await page.route("**/photos/steam.jpg", async (route) => {
          await original.promise;
          await route.fallback();
        });
        const image = page.locator("#lightbox[open] img");
        const box = (el: HTMLElement) => [
          el.offsetLeft,
          el.offsetTop,
          el.offsetWidth,
          el.offsetHeight,
        ];
        let before;
        try {
          await page.goto(host + "/photos/on-the-ridge/#steam", { waitUntil: "domcontentloaded" });
          await page.locator(".album figure[hidden]").first().waitFor({ state: "attached" });
          assert.deepEqual(previews, ["/photos/steam-small.webp"]);
          preview.resolve();
          await page.locator("#steam img").evaluate((el: HTMLImageElement) => el.decode());
          await page.locator("#steam .enlarge").click();
          await image.evaluate((el: HTMLImageElement) => el.decode());
          before = await image.evaluate(box);
          assert.ok(before[2] > 912, "The preview should occupy the full zoom width");
        } finally {
          preview.resolve();
          original.resolve();
        }
        await page.waitForFunction(() => {
          const photo = document.querySelector<HTMLImageElement>("#lightbox img")!;
          return photo.complete && photo.currentSrc.endsWith("/steam.jpg");
        });
        assert.deepEqual(await image.evaluate(box), before);
        await page.keyboard.press("Escape");
        await page.locator("#steam .enlarge:focus").waitFor();
      }
    );

    await suite.test(
      "A restored tablet trail reserves its height before reader scripts arrive",
      async (t) => {
        const page = await visit(browser, t, { width: 768 });
        await page.addInitScript(() => sessionStorage.setItem("reading-scene", "steam"));
        const modules = Promise.withResolvers<void>();
        await page.route("**/_astro/*.js", async (route) => {
          await modules.promise;
          await route.fallback();
        });
        const geometry = () => [
          document.querySelector<HTMLElement>(".topline")!.offsetHeight,
          document.querySelector<HTMLElement>("#opening")!.offsetTop,
          document.querySelector<HTMLElement>(".meter .cut")!.offsetWidth,
        ];
        let initial;
        try {
          await page.goto(host + post, { waitUntil: "commit" });
          await page.waitForFunction(() => document.readyState !== "loading");
          await page.locator('.meter img[src$="trail-steam.webp"]').waitFor({ state: "attached" });
          initial = await page.evaluate(geometry);
        } finally {
          modules.resolve();
        }
        await page.locator(".reader.ready").waitFor();
        await page.waitForLoadState("load");
        assert.deepEqual(await page.evaluate(geometry), initial);
      }
    );

    await suite.test(
      "The selected negative is fetched once and the palette changes as a unit",
      async (t) => {
        const page = await visit(browser, t, { width: 1200, reducedMotion: "no-preference" });
        const requests: string[] = [];
        page.on("request", (request) => {
          const path = new URL(request.url()).pathname;
          if (/^\/(photos\/[^/]+(?:\.jpg|-small\.webp)|scenes\/[^/]+\.png)$/.test(path))
            requests.push(path);
        });
        await page.goto(host + "/?scene=glacier");
        await page.locator(".land[data-ready]:not([data-boot])").waitFor();
        assert.equal(
          page.workers().length,
          1,
          "The renderer should be running off the main thread"
        );
        await page.evaluate(() => {
          window.paletteGaps = [];
          const land = document.querySelector<HTMLElement>(".land")!;
          const html = document.documentElement;
          new MutationObserver(() => {
            if (html.dataset.theme !== land.dataset.exposure)
              window.paletteGaps.push([html.dataset.theme, land.dataset.exposure]);
          }).observe(html, { attributes: true, attributeFilter: ["data-theme"] });
        });
        await page.locator(".tone").click();
        await page.locator('html[data-theme="dark"]:not([data-switching])').waitFor();
        assert.deepEqual(await page.evaluate(() => window.paletteGaps), []);
        assert.deepEqual([...requests].sort(), [
          "/photos/glacier-small.webp",
          "/scenes/glacier.png",
        ]);
        assert.equal(await page.locator(".land").getAttribute("data-art"), "glacier");
        const glacier = await page.locator(".print canvas").elementHandle();
        const turn = async (id: string) => {
          await page.locator(`[data-place="${id}"]`).click();
          await page.locator(`html[data-scene="${id}"] .outgoing`).waitFor({ state: "attached" });
          await page.locator(".outgoing").waitFor({ state: "detached" });
        };
        await turn("water");
        await turn("glacier");
        assert.ok(
          await glacier.evaluate(
            (node) => node === document.querySelector<HTMLCanvasElement>(".print canvas")
          )
        );
        assert.equal(new Set(requests).size, requests.length);
        assert.deepEqual([...requests].sort(), [
          "/photos/glacier-small.webp",
          "/photos/water-small.webp",
          "/scenes/glacier.png",
          "/scenes/water.png",
        ]);
        assert.ok(page.workers().length <= 2);
      }
    );

    await suite.test("An immediate selection survives a theme switch and slow photo", async (t) => {
      const page = await visit(browser, t, { width: 1088 });
      const photo = Promise.withResolvers<void>();
      await page.route("**/photos/water-small.webp", async (route) => {
        await photo.promise;
        await route.fallback();
      });
      try {
        await page.goto(host + "/?scene=saxer");
        await page.locator(".land[data-ready]").waitFor();
        await page.locator("[data-place=water]").click();
        assert.equal(await page.locator(".land").getAttribute("data-art"), "water");
        await page.locator(".tone").click();
        await page
          .locator('html[data-theme="dark"]:not([data-switching]) .land[data-exposure="dark"]')
          .waitFor();
        assert.equal(await page.locator("html").getAttribute("data-scene"), "saxer");
      } finally {
        photo.resolve();
      }
      await page
        .locator('html[data-scene="water"] .land[data-paused="true"][data-exposure="dark"]')
        .waitFor();
      assert.equal(await page.locator("[data-place=water]").getAttribute("aria-pressed"), "true");
    });

    await suite.test(
      "Pausing the first ink step leaves the weather visible and still",
      async (t) => {
        const page = await visit(browser, t, { reducedMotion: "no-preference" });
        await page.addInitScript(() => {
          const observer = new MutationObserver(() => {
            const pause = document.querySelector<HTMLElement>(".land[data-boot] .motion")!;
            if (!pause) return;
            observer.disconnect();
            pause.click();
          });
          observer.observe(document, {
            subtree: true,
            attributes: true,
            attributeFilter: ["data-boot"],
          });
        });
        await page.goto(host + "/?scene=steam");
        await page.locator('.land[data-ready][data-paused="true"]:not([data-boot])').waitFor();
        await page.waitForFunction(() => {
          const canvas = document.createElement("canvas");
          canvas.width = canvas.height = 64;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(document.querySelector<HTMLCanvasElement>(".outside")!, 0, 0, 64, 64);
          return ctx.getImageData(0, 0, 64, 64).data.some((v, i) => i % 4 === 3 && v);
        });
        const weather = () =>
          page.locator(".outside").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL());
        const paused = await weather();
        await settleType(page);
        assert.ok((await weather()) === paused);
        await page.locator(".motion").click();
        await page.locator(".land[data-running=true]").waitFor();
      }
    );

    await suite.test("The same landscape and motion controls work without a worker", async (t) => {
      const page = await visit(browser, t);
      await page.addInitScript(() => Object.defineProperty(window, "Worker", { value: undefined }));
      await page.goto(host + "/?scene=cliff");
      await page.locator('.land[data-ready][data-paused="true"]').waitFor();
      await page.locator(".motion").click();
      await page.locator(".land[data-running=true]").waitFor();
      const actor = page.locator(".actor");
      const initial = await actor.evaluate((el) => el.style.transform);
      await page.waitForFunction(
        (pose) => document.querySelector<HTMLElement>(".actor")!.style.transform !== pose,
        initial
      );
      await page.locator(".motion").click();
      assert.equal(await page.locator(".land").getAttribute("data-paused"), "true");
      assert.equal(await page.locator(".land[data-fallback]").count(), 0);
    });

    await suite.test("The cover fits the phone and still scrolls with enlarged text", async (t) => {
      const page = await visit(browser, t, { width: 430 });
      await page.setViewportSize({ width: 430, height: 739 });
      await page.goto(host + "/?scene=water");
      await page.locator(".land[data-ready]").waitFor();
      await settleType(page);
      assert.deepEqual(
        await page.evaluate(() => {
          const html = document.documentElement;
          scrollTo(0, 100);
          return [
            scrollY,
            html.scrollHeight - innerHeight,
            getComputedStyle(html).overscrollBehaviorY,
          ];
        }),
        [0, 0, "none"]
      );
      await page.addStyleTag({ content: "html { font-size: 200% }" });
      await settleType(page);
      assert.ok(
        await page.evaluate(() => {
          scrollTo(0, document.body.scrollHeight);
          return (
            scrollY > 0 &&
            document.querySelector<HTMLElement>(".place")!.getBoundingClientRect().bottom <=
              innerHeight
          );
        })
      );
    });

    await suite.test(
      "Phone artwork continues below the toolbar without moving controls",
      async (t) => {
        const page = await visit(browser, t, { width: 393, phone: true });
        await page.goto(host + "/?scene=saxer");
        await page.locator(".land[data-ready]").waitFor();
        const measure = () =>
          page.evaluate(() => {
            const bottom = (s: string) =>
              document.querySelector<HTMLElement>(s)!.getBoundingClientRect().bottom;
            return [
              scrollY,
              bottom(".print canvas") - innerHeight,
              bottom(".motion") <= innerHeight,
              bottom(".actor") <= innerHeight,
            ];
          });
        await page.evaluate(() => scrollTo(0, 100));
        await settleType(page);
        assert.deepEqual(await measure(), [0, 157, true, true]);
        await page.click("[data-place=cliff]");
        await page.waitForFunction(() => document.documentElement.dataset.scene === "cliff");
        assert.deepEqual(await measure(), [0, 157, true, true]);
        // A nonzero top inset already belongs to the status bar. Only the
        // remaining space belongs below the visual viewport.
        await page.addStyleTag({ content: "body.cover { --safe-top: 59px }" });
        // Playwright resizes the simulated screen along with the viewport.
        await page.evaluate(() =>
          Object.defineProperty(screen, "height", { value: screen.height })
        );
        await page.setViewportSize({ width: 393, height: 745 });
        await page.waitForFunction(
          () => document.body.style.getPropertyValue("--glass") === "48px"
        );
        await page.waitForFunction(() => {
          const sky = document.querySelector<HTMLCanvasElement>(".sky canvas")!;
          return sky && Math.abs(sky.getBoundingClientRect().top) < 1;
        });
        assert.deepEqual(await measure(), [0, 48, true, true]);
        assert.equal(
          await page.evaluate(
            () =>
              getComputedStyle(document.documentElement).backgroundColor ===
              getComputedStyle(document.body).backgroundColor
          ),
          true
        );
        await page.addStyleTag({ content: "html {font-size:200%}" });
        await page.locator("body:not([data-glass])").waitFor();
        assert.ok(
          await page.evaluate(() => {
            scrollTo(0, 200);
            return scrollY > 0;
          })
        );
      }
    );

    for (const route of ["/?scene=saxer", "/blog/", "/about/", "/404.html", "/blog/?short"]) {
      // oxlint-disable-next-line no-await-in-loop
      await suite.test(
        `The phone theme reveal keeps the foreground under Safari's toolbar on ${route}`,
        async (t) => {
          const page = await visit(browser, t, {
            width: 393,
            phone: true,
            reducedMotion: "no-preference",
          });
          if (route.endsWith("?short")) await page.setViewportSize({ width: 393, height: 510 });
          await page.goto(host + route);
          await page.locator(".land[data-ready]:not([data-boot])").waitFor();
          const switchTheme = async (theme: string) => {
            const coverage = await page.evaluate(async () => {
              const land = document.querySelector<HTMLElement>(".land")!;
              const old = land.querySelector<HTMLCanvasElement>(".print canvas")!;
              const bottom = old.getBoundingClientRect().bottom;
              const switched = new Promise((report) => {
                const observer = new MutationObserver(() => {
                  const previous = land.querySelector<HTMLElement>(".previous-palette")!;
                  if (!previous && document.documentElement.hasAttribute("data-switching")) return;
                  observer.disconnect();
                  const next = land.querySelector<HTMLCanvasElement>(".print canvas")!;
                  report([
                    previous?.contains(old),
                    old.getBoundingClientRect().bottom === bottom,
                    next !== old && next.getBoundingClientRect().bottom === bottom,
                    bottom > innerHeight && Math.abs(previous?.getBoundingClientRect().top) < 1,
                    Math.abs(
                      previous?.querySelector<HTMLElement>(".field")!.offsetHeight -
                        document.querySelector<HTMLElement>("body > .field")!.offsetHeight
                    ) <= 1,
                    next.getAnimations().length > 0,
                  ]);
                });
                observer.observe(land, { childList: true });
                observer.observe(document.documentElement, { attributeFilter: ["data-switching"] });
              });
              document.querySelector<HTMLElement>(".tone")!.click();
              return switched;
            });
            assert.deepEqual(coverage, [true, true, true, true, true, true]);
            await page.locator(`html[data-theme="${theme}"]:not([data-switching])`).waitFor();
            assert.equal(await page.locator(".previous-palette").count(), 0);
          };
          await switchTheme("light");
          await switchTheme("dark");
        }
      );
    }
    await suite.test("Writing uses a full sky and only the circular theme reveal", async (t) => {
      const page = await visit(browser, t, { width: 393, reducedMotion: "no-preference" });
      await page.setViewportSize({ width: 393, height: 695 });
      await page.goto(host + "/blog/");
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      const geometry = () =>
        page.evaluate(() =>
          [".mast", ".posts", ".land", ".plate"].map((selector) => {
            const { top, bottom } = document
              .querySelector<HTMLElement>(selector)!
              .getBoundingClientRect();
            return [top, bottom];
          })
        );
      const before = await geometry();
      const bottom = await page.evaluate(() => document.body.getBoundingClientRect().bottom);
      assert.deepEqual(before[2], [0, bottom]);
      await page.evaluate(() => {
        const start = document.startViewTransition.bind(document);
        document.startViewTransition = (callback) => {
          const transition = start(callback);
          transition.ready.then(() => {
            document.documentElement.dataset.reveal = getComputedStyle(
              document.documentElement,
              "::view-transition-new(root)"
            ).animationName;
          });
          return transition;
        };
      });
      await page.click(".tone");
      await page.locator('html[data-theme="light"]:not([data-switching])').waitFor();
      assert.equal(await page.locator("html").getAttribute("data-reveal"), "reveal-paper");
      assert.deepEqual(await geometry(), before);
    });

    await suite.test(
      "Slow phone scrolling keeps the walker and line on the same frame",
      async (t) => {
        const page = await visit(browser, t, {
          phone: true,
          width: 390,
          deviceScaleFactor: 3,
          reducedMotion: "no-preference",
        });
        await page.goto(host + "/blog/the-last-console-log/");
        await settleType(page);
        const readings = await page.evaluate(async () => {
          const figure = document.querySelector<SVGSVGElement>(".meter .figure")!;
          const line = document.querySelector<SVGSVGElement>(".meter .line")!;
          const width = line.viewBox.baseVal.width;
          const distance = document.documentElement.scrollHeight - innerHeight;
          const frame = () => new Promise(requestAnimationFrame);
          scrollTo(0, Math.floor(distance * 0.32));
          await frame();
          await frame();
          const samples = [];
          // Scroll in small increments, pause on the screen and reverse direction.
          for (const dy of [4, 4, 4, 4, 0, -4, -4, -4, -4]) {
            scrollBy(0, dy);
            // Sample after the reader's scroll handler has painted the update.
            // oxlint-disable-next-line no-await-in-loop
            await frame();
            // oxlint-disable-next-line no-await-in-loop
            await frame();
            const translated = new DOMMatrixReadOnly(getComputedStyle(figure).transform).m41;
            const x = (translated / figure.getBoundingClientRect().width) * 16;
            const expected = 8 + ((width - 16) * scrollY) / distance;
            samples.push({
              error: (Math.abs(x - expected) * distance) / (width - 16),
              transitions: figure.getAnimations().length + line.getAnimations().length,
            });
          }
          return samples;
        });
        for (const { error, transitions } of readings) {
          assert.equal(transitions, 0, "no trailing CSS animation during a drag");
          assert.ok(error < 1, "walker lags the document by " + error + " scroll pixels");
        }
      }
    );

    await suite.test("The phone trail eases toward the current reading percentage", async (t) => {
      const page = await visit(browser, t, { width: 390, reducedMotion: "no-preference" });
      await page.goto(host + post);
      await settleType(page);
      const result = await page.evaluate(async () => {
        const figure = document.querySelector<HTMLElement>(".meter .figure")!;
        const percent = document.querySelector<HTMLElement>(".meter .percent")!;
        const start = figure.style.transform;
        scrollTo(0, (document.documentElement.scrollHeight - innerHeight) * 0.125);
        const positions = new Set();
        const end = performance.now() + 500;
        do {
          // Sample successive frames of the same scroll gesture.
          // oxlint-disable-next-line no-await-in-loop
          await new Promise(requestAnimationFrame);
          if (percent.textContent === "12%") positions.add(figure.style.transform);
        } while (performance.now() < end);
        return [positions.size, positions.has(start), percent.textContent] as const;
      });
      assert.ok(result[0] > 1);
      assert.deepEqual(result.slice(1), [false, "12%"]);
    });

    await suite.test("The reader carries the selected waterline", async (t) => {
      const page = await visit(browser, t, { reducedMotion: "no-preference" });
      await page.goto(host + "/");
      await page.locator(".land[data-ready]").waitFor();
      await page.locator("[data-place=water]").click();
      const latest = page.locator(".read");
      const url = await latest.evaluate((link: HTMLAnchorElement) => link.href);
      await latest.click();
      await page.waitForURL(url);
      await page.locator('.meter img[src$="trail-water.webp"]').waitFor({ state: "attached" });
      await page.waitForFunction(
        () => document.querySelector<HTMLElement>(".cut .body")!.style.display === "none"
      );
    });

    await suite.test(
      "Compact toolbar labels share a baseline at every progress width",
      async (t) => {
        const page = await visit(browser, t, { width: 810 });
        await page.goto(host + post);
        await page.locator(".reader.ready").waitFor();
        /* oxlint-disable no-await-in-loop -- resize the same toolbar in sequence */
        for (const width of [810, 390, 337, 320]) {
          await page.setViewportSize({ width, height: 844 });
          await settleType(page);
          const positions = await page.locator(".topline").evaluate((bar) => {
            const percent = bar.querySelector<HTMLElement>(".percent")!;
            return ["0%", "51%", "100%"].map((label) => {
              percent.textContent = label;
              return [".return", ".percent", ".open-menu"].map((selector) => {
                const el = bar.querySelector<HTMLElement>(selector)!;
                const range = document.createRange();
                range.selectNodeContents(
                  [...el.childNodes].find(
                    (node) => node.nodeType === Node.TEXT_NODE && node.textContent?.trim()
                  )!
                );
                return [el.getBoundingClientRect().left, range.getBoundingClientRect().bottom];
              });
            });
          });
          for (const row of positions) {
            assert.deepEqual(row, positions[0]);
            const bottoms = row.map(([, y]) => y);
            assert.ok(Math.max(...bottoms) - Math.min(...bottoms) <= 1, JSON.stringify(row));
          }
        }
        /* oxlint-enable no-await-in-loop */
      }
    );

    await suite.test("Link feedback keeps the label and icon in place", async (t) => {
      const page = await visit(browser, t, { width: 810, reducedMotion: "no-preference" });
      await page.goto(host + post);
      await page.locator(".reader.ready").waitFor();
      await settleType(page);
      const link = page.locator(".topline .return");
      await page.evaluate(() =>
        Promise.allSettled(
          document
            .getAnimations()
            .filter((a) => a.effect!.getTiming().iterations !== Infinity)
            .map((a) => a.finished)
        )
      );
      const geometry = async () => [
        await link.boundingBox(),
        await link.locator(".icon").boundingBox(),
      ];
      const bounds = await geometry();
      const check = async (offset: number) => {
        await page.waitForFunction((x) => {
          const tip = document.querySelector<HTMLElement>(
            ".topline .return .back path:last-child"
          )!;
          const matrix = new DOMMatrix(getComputedStyle(tip).transform);
          return matrix.e === x && matrix.f === 0;
        }, offset);
        assert.deepEqual(await geometry(), bounds);
      };
      await link.focus();
      await check(-4);
      await link.blur();
      await check(0);
      await link.hover();
      await check(-4);
      await page.mouse.move(0, 200);
      await check(0);
    });

    await suite.test(
      "About interests change the visible intro preview and landscape character together",
      async (t) => {
        const page = await visit(browser, t);
        await page.goto(host + "/about/");
        const land = page.locator(".land");
        const choose = async (name: string, part: string) => {
          const button = page.locator('[data-interest="' + name + '"]');
          await button.click();
          assert.equal(await button.getAttribute("aria-pressed"), "true");
          assert.doesNotMatch(
            await button.evaluate((el) => getComputedStyle(el).textDecorationLine),
            /underline/
          );
          assert.equal(await page.locator('[data-interest][aria-pressed="true"]').count(), 1);
          assert.equal(await land.getAttribute("data-character"), name);
          const preview = page.locator(
            `.intro .interest-preview[data-character="${name}"] .figure:visible`
          );
          assert.equal(await preview.locator(part).count(), 1);
          assert.ok(
            await preview.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight)
          );
          assert.equal(await land.locator(".pose " + part).count(), 1);
        };
        await page.locator(".land[data-ready]").waitFor();
        const intro = page.locator(".intro > p");
        assert.match(await intro.innerText(), /applied AI\.\s+I\s+use nvim btw,\s+run marathons/);
        assert.deepEqual(
          await intro
            .locator("button")
            .evaluateAll((buttons: HTMLElement[]) =>
              buttons.map((button) => [
                button.innerText.trim(),
                getComputedStyle(button).textDecorationLine,
              ])
            ),
          [
            ["use nvim btw", "none"],
            ["run marathons", "none"],
            ["enjoy photography", "none"],
            ["love traveling", "none"],
            ["read technical books", "none"],
          ]
        );
        const colors = await intro
          .locator("[data-interest]")
          .evaluateAll((buttons: HTMLElement[]) =>
            buttons.map((button) => getComputedStyle(button).color)
          );
        assert.equal(new Set(colors).size, 1);
        assert.notEqual(colors[0], await intro.evaluate((el) => getComputedStyle(el).color));
        await choose("code", ".laptop");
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
        await page.locator(".tone").click();
        await page.locator('.land[data-exposure="light"]').waitFor();
        assert.equal(await land.getAttribute("data-character"), "read");
        assert.equal(await land.locator(".pose .book").count(), 1);
        assert.equal(await land.locator(".pose .laptop").count(), 0);
      }
    );

    await suite.test(
      "The name cycles characters only on the homepage and navigation links stay free of underlines",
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
        async function checkArrow(path: string) {
          await page.mouse.move(0, 0);
          await page.goto(host + path);
          await settleType(page);
          const arrow = page.locator(".pen-arrow").first();
          const active = () => arrow.evaluate((el) => el.getAnimations({ subtree: true }).length);
          const size = await arrow.evaluate((el) => {
            // A busy runner can receive the hover result after the transition ends.
            window.pageAnimations = [];
            el.addEventListener("transitionrun", (event) => {
              window.pageAnimations.push((event as TransitionEvent).propertyName);
            });
            return [el.clientWidth, el.clientHeight];
          });
          await arrow.hover();
          await page.waitForFunction(() => window.pageAnimations.includes("transform"));
          assert.deepEqual(await arrow.evaluate((el) => [el.clientWidth, el.clientHeight]), size);
          await page.emulateMedia({ reducedMotion: "reduce" });
          assert.equal(await active(), 0);
          await page.mouse.move(0, 0);
          await page.evaluate(() => (window.pageAnimations = []));
          await arrow.hover();
          await settleType(page);
          assert.deepEqual(await page.evaluate(() => window.pageAnimations), []);
          assert.deepEqual(await arrow.evaluate((el) => [el.clientWidth, el.clientHeight]), size);
          await page.emulateMedia({ reducedMotion: "no-preference" });
        }
        await checkArrow("/");
        await checkArrow("/blog/");
      }
    );

    await suite.test(
      "Arrows extend inside fixed controls and photo links stay free of underlines",
      async (t) => {
        const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
        const checkIcon = async (selector: string) => {
          await page.locator(selector).first().hover();
          await page.waitForFunction((query) => {
            const icon = document.querySelector<HTMLElement>(query)!;
            const matrix = new DOMMatrix(getComputedStyle(icon.lastElementChild!).transform);
            if (icon.classList.contains("download")) {
              return matrix.e === 0 && matrix.f === 0 && Math.abs(matrix.a - 1.34) < 0.001;
            }
            const x = icon.classList.contains("back") ? -4 : 4;
            const y = icon.classList.contains("external") ? -4 : 0;
            return matrix.e === x && matrix.f === y;
          }, selector);
        };
        const decoration = (el: HTMLElement) => getComputedStyle(el).textDecorationLine;
        await page.goto(host + "/");
        assert.equal(
          await page.locator('.frame[aria-pressed="true"] span').evaluate(decoration),
          "none"
        );
        await checkIcon(".arrows button:enabled .back");
        await checkIcon(".read .pen-arrow");
        await page.goto(host + "/about/");
        await checkIcon(".contact .external");
        await checkIcon(".contact .forward");
        await page.goto(host + "/blog/");
        await checkIcon(".posts .forward");
        assert.equal(await page.locator(".formats").count(), 0);
        assert.equal(await page.locator(".follow").evaluate(decoration), "none");
        await page.goto(host + post);
        await checkIcon("#opening .formats .download");
        assert.equal(await page.locator(".formats button").first().evaluate(decoration), "none");
        assert.equal(await page.locator(".formats a").first().evaluate(decoration), "none");
        await page.goto(host + "/");
        await page.locator('.mast a[href="/photos/"]').click();
        await page.waitForURL(host + "/photos/");
        const title = page.locator(".series-grid a strong").first();
        await checkIcon(".series-grid strong .forward");
        assert.equal(await title.evaluate(decoration), "none");
        await page.goto(host + "/photos/on-the-ridge/");
        const links = page.locator(".photo-index a, .picture-links a, .series-links a");
        assert.ok(await links.count());
        assert.ok(
          await links.evaluateAll((items) =>
            items.every((link) => getComputedStyle(link).textDecorationLine === "none")
          )
        );
      }
    );

    await suite.test("Photo credits animate in place and respect motion settings", async (t) => {
      const page = await visit(browser, t, { reducedMotion: "no-preference" });
      async function checkCredit(path: string) {
        await page.goto(host + path);
        await settleType(page);
        const button = page.locator(".credit button");
        await button.evaluate((el) => el.scrollIntoView({ block: "center" }));
        await settleType(page);
        const pose = () => button.locator(".nod").getAttribute("transform");
        if (path !== "/photos/") {
          assert.equal(await button.getAttribute("aria-label"), "Play photographer animation");
          assert.equal(await pose(), null);
          await button.click();
        }
        // WebKit can scroll a focused button into view during the click.
        // Measure the credit in the document so scrolling isn't a layout change.
        const bounds = () =>
          button.evaluate((el) => {
            const { x, y, width, height } = el.getBoundingClientRect();
            return [x + scrollX, y + scrollY, width, height];
          });
        const position = await bounds();
        const initial = await pose();
        await page.waitForFunction(
          (before) =>
            document.querySelector<HTMLElement>(".credit .nod")!.getAttribute("transform") !==
            before,
          initial
        );
        await button.click();
        const paused = await pose();
        await page.evaluate(() => new Promise<void>((done) => setTimeout(done, 120)));
        assert.equal(await pose(), paused);
        assert.deepEqual(await bounds(), position);
      }
      await checkCredit("/photos/");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await checkCredit("/photos/on-the-ridge/");
    });

    await suite.test(
      "Pointing moves the walker onto the near saddle without a marker",
      async (t) => {
        const page = await visit(browser, t, { width: 1100 });
        await page.goto(host + "/?scene=evening");
        const land = page.locator('.land[data-art="evening"][data-ready]');
        await land.waitFor();
        const plate = (await land.locator(".plate").boundingBox())!;
        const x = plate.x + plate.width * 0.59;
        const bottom = plate.y + plate.height;
        await page.mouse.click(x, bottom - 14);
        const actor = (await land.locator(".actor").boundingBox())!;
        assert.ok(Math.abs(actor.x + actor.width / 2 - x) < 2);
        // The foreground pass is near the bottom. The skyline is over 150px higher.
        const clearance = bottom - actor.y - actor.height;
        assert.ok(clearance > 0 && clearance < 100, String(clearance));
        assert.ok(await land.locator("canvas.inside").evaluate((el) => el.hasAttribute("hidden")));
      }
    );

    await suite.test("Character changes and turns keep one runner without shadows", async (t) => {
      const page = await visit(browser, t, { width: 1440, reducedMotion: "no-preference" });
      await page.goto(host + "/?scene=sunlight");
      const land = page.locator('.land[data-art="sunlight"][data-ready]');
      await land.waitFor();
      // Interrupt the first switch before it has settled.
      const counts = await page.locator("button.brand").evaluate((brand: HTMLButtonElement) =>
        Array.from({ length: 2 }, () => {
          brand.click();
          return document.querySelectorAll(".actor .figure").length;
        })
      );
      assert.deepEqual(counts, [1, 1]);
      assert.equal(await land.getAttribute("data-character"), "run");
      const actor = land.locator(".actor");
      await actor.press("ArrowLeft");
      await page.waitForFunction(
        () => new DOMMatrix(getComputedStyle(document.querySelector(".pose")!).transform).a === -1
      );
      assert.equal(await actor.locator(".figure").count(), 1);
      assert.equal(await actor.evaluate((el) => getComputedStyle(el).filter), "none");
      assert.ok(await land.locator("canvas.effects").evaluate((el) => el.hasAttribute("hidden")));
    });

    await suite.test("Runner taps do not jump or skip ahead while paused", async (t) => {
      const page = await visit(browser, t, { width: 1100 });
      const now = new Date("2026-01-01T00:00:00Z");
      await page.clock.install({ time: now });
      await page.goto(host + "/?scene=cottage");
      await page.locator(".land[data-ready]").waitFor();
      await page.locator("button.brand").click({ clickCount: 2 });
      const actor = page.locator('.land[data-character="run"] .actor');
      const plate = (await page.locator(".plate").boundingBox())!;
      const tap = () => page.mouse.click(770, plate.y + plate.height - 25);
      const start = await actor.boundingBox();
      await tap();
      assert.deepEqual(await actor.boundingBox(), start);
      await page.clock.pauseAt(new Date(now.getTime() + 60000));
      await page.locator(".motion").evaluate((el: HTMLButtonElement) => el.click());
      await tap();
      // The runner stays grounded through the opening watch check.
      await page.clock.runFor(350);
      assert.deepEqual(await actor.boundingBox(), start);
      await page.clock.runFor(1000);
      assert.ok((await actor.boundingBox())!.x > start!.x);
    });

    await suite.test("Walking advances between pixels on a phone", async (t) => {
      const page = await visit(browser, t);
      const now = new Date("2026-01-01T00:00:00Z");
      await page.clock.install({ time: now });
      await page.goto(host + "/?scene=evening");
      await page.locator(".land[data-ready]").waitFor();
      await page.clock.pauseAt(new Date(now.getTime() + 60000));
      await page.locator(".motion").evaluate((el: HTMLButtonElement) => el.click());
      await page.clock.runFor(1200);
      // During a steady walk, rounding to device pixels freezes alternate frames.
      const actor = page.locator(".actor");
      const position = () =>
        actor.evaluate((el: HTMLElement) => new DOMMatrix(el.style.transform).e);
      let previous = await position();
      /* oxlint-disable no-await-in-loop -- read each position before advancing the clock */
      for (let i = 0; i < 24; i++) {
        await page.clock.runFor(16);
        const x = await position();
        assert.ok(x > previous && x < previous + 1, String(x - previous));
        previous = x;
      }
      /* oxlint-enable no-await-in-loop */
    });

    await suite.test(
      "The flock lifts off once, pauses in flight and clears the ridge",
      async (t) => {
        const page = await visit(browser, t);
        const now = new Date("2026-01-01T00:00:00Z");
        await page.clock.install({ time: now });
        await page.goto(host + "/?scene=cottage");
        await page.locator(".land[data-ready]").waitFor();
        await page.clock.pauseAt(new Date(now.getTime() + 60000));
        const toggle = () =>
          page.locator(".motion").evaluate((el: HTMLButtonElement) => el.click());
        const birds = page.locator("canvas.effects");
        const frame = () => birds.evaluate((el: HTMLCanvasElement) => el.toDataURL());
        assert.ok(await birds.isHidden());
        await toggle();
        await page.clock.runFor(3850);
        assert.ok(await birds.isVisible());
        const rising = await frame();
        await page.clock.runFor(200);
        assert.notEqual(await frame(), rising);
        await toggle();
        const paused = await frame();
        await page.clock.runFor(500);
        assert.ok((await frame()) === paused);
        await toggle();
        await page.clock.runFor(5900);
        assert.ok(await birds.isHidden());
      }
    );

    await suite.test(
      "The photographer reveals the original at display density and leaves the actor intact",
      async (t) => {
        const page = await visit(browser, t, { deviceScaleFactor: 3 });
        const photos: string[] = [];
        page.on("request", (request) => {
          const path = new URL(request.url()).pathname;
          if (path.endsWith("-small.webp") || path.endsWith(".jpg")) photos.push(path);
        });
        await page.goto(host + "/?scene=water");
        await page.locator(".land[data-ready]").waitFor();
        await page.locator("button.brand").click();
        const actor = page.locator(".actor");
        const original = await actor.locator(".figure").elementHandle();
        const shot = page.locator(".exposure");
        await actor.press("ArrowUp");
        assert.equal(await shot.count(), 0);
        assert.deepEqual(photos, ["/photos/water-small.webp"]);
        await page.locator(".motion").click();
        await page.waitForFunction(
          () => getComputedStyle(document.querySelector(".costume")!).opacity === "0"
        );
        const image = await shot.evaluate((el: HTMLCanvasElement) => ({
          width: el.width,
          height: el.height,
          displayHeight: el.clientHeight,
          alpha: el.getContext("2d")!.getImageData(el.width >> 1, el.height - 4, 1, 1).data[3],
        }));
        assert.equal(image.width, 390 * 3);
        assert.equal(image.height, image.displayHeight * 3);
        assert.ok(image.alpha > 240);
        await shot.waitFor({ state: "detached" });
        assert.ok(await original.evaluate((el) => el.isConnected));
        assert.equal(
          await actor.locator(".costume").evaluate((el) => getComputedStyle(el).opacity),
          "1"
        );
        await page.mouse.click(298, 798);
        await shot.waitFor();
        await page.locator(".motion").click();
        assert.equal(await shot.count(), 0);
        assert.deepEqual(photos, ["/photos/water-small.webp", "/photos/water.jpg"]);
      }
    );

    await suite.test("All four characters animate and respond to the motion control", async (t) => {
      const page = await visit(browser, t);
      await page.goto(host + "/");
      const land = page.locator(".land");
      const motion = land.locator(".motion");
      await motion.click();
      async function checkPose(character: string, part: string) {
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
      await page.locator("button.brand").click({ clickCount: 3 });
      assert.equal(await land.getAttribute("data-character"), "code");
      await page.locator("[data-place=water]").click();
      await page.locator('.land[data-art="water"][data-character="walk"]').waitFor();
      assert.equal(await land.locator(".pose .pack").count(), 1);
    });

    await suite.test(
      "The chapter marker follows reflow and scrolling in both directions",
      async (t) => {
        const page = await visit(browser, t, { width: 1440 });
        await page.goto(host + post);
        await page.evaluate(() => document.fonts.ready);
        assert.ok(await page.locator("#opening .formats").isVisible());
        assert.ok(await page.locator(".way .article-links").isVisible());
        assert.ok(await page.locator(".after .article-links").isHidden());
        assert.ok(
          await page.locator("article").evaluate((el: HTMLElement) => el.offsetWidth > 680)
        );
        const tab = await fullTabKey(browser);
        await page.locator(".way .tone").focus();
        await page.keyboard.press(tab);
        await page.locator("#contents summary:focus").waitFor();
        await page.keyboard.press(tab);
        await page.locator('.outline a[href="#opening"]:focus').waitFor();
        await page.setViewportSize({ width: 1366, height: 768 });
        async function checkSection(id: string) {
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
        await settleType(page);
        assert.ok(
          await page
            .locator(".outline-home")
            .evaluate((el) => el.scrollHeight <= el.clientHeight + 1),
          "expanded chapters should fit on a laptop"
        );
        await page.setViewportSize({ width: 1180, height: 480 });
        assert.ok(await page.locator(".outline-home").evaluate((el) => el.clientHeight >= 96));
        assert.ok(
          await page
            .locator(".meter")
            .evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight)
        );
        await page.setViewportSize({ width: 1080, height: 720 });
        assert.ok(await page.locator(".way .article-links").isHidden());
        assert.ok(await page.locator(".after .article-links").isVisible());
        await checkSection("being-a-sdet");
        await checkSection("have-meaningful-error-messages");
      }
    );

    await suite.test("Article footer aligns one row or two mobile columns", async (t) => {
      const page = await visit(browser, t, { width: 851 });
      await page.goto(host + post);
      await page.evaluate(() => document.fonts.ready);
      const positions = (selector: string) =>
        page.locator(".after " + selector).evaluateAll((items) =>
          items.map((item) => {
            const { x, y } = item.getBoundingClientRect();
            return { x, y };
          })
        );
      const row = await positions(".article-links :is(a, button)");
      assert.ok(row.length >= 6 && row.every(({ y }) => y === row[0].y));
      async function checkColumns(width: number) {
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

    await suite.test("Without JS, home keeps dark outlines and skips modules", async (t) => {
      const page = await visit(browser, t, { width: 1280, script: false });
      const modules: string[] = [];
      page.on("request", (request) => {
        const path = new URL(request.url()).pathname;
        if (path.endsWith(".js")) modules.push(path);
      });
      await page.goto(host + "/");
      const stroke = await page
        .locator('.actor .figure:first-child [stroke="#f3f0e7" i]')
        .first()
        .evaluate((el) => getComputedStyle(el).stroke);
      assert.equal(stroke, "rgb(24, 41, 31)");
      assert.deepEqual(modules, []);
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
              const rect = (selector: string) =>
                document.querySelector<HTMLElement>(selector)!.getBoundingClientRect();
              const title = document.querySelector<HTMLElement>(".archive-title h1")!;
              const fits = (el: HTMLElement, lines: number) =>
                el.scrollWidth <= el.clientWidth + 1 &&
                el.clientHeight <= parseFloat(getComputedStyle(el).lineHeight) * lines + 1;
              return {
                clear: rect(".actor").top >= rect(".field").bottom,
                expanded: rect(".actor").width > innerWidth * 0.073,
                titles:
                  !title ||
                  (fits(title, 1) && fits(document.querySelector<HTMLElement>(".posts h2")!, 2)),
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
        const article = page.locator(`.posts h2 a[href="${post}"]`);
        await article.waitFor();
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
        await article.click();
        await page.evaluate(() =>
          Object.defineProperty(navigator, "clipboard", {
            value: {
              writeText: async (text: string) => {
                window.copyCount = (window.copyCount || 0) + 1;
                window.copied = text;
              },
            },
          })
        );
        assert.equal(await page.locator('.formats a[type="text/markdown"]').count(), 0);
        const copy = page.locator("#opening .formats button");
        await copy.click();
        await page.locator("#opening .formats button:disabled", { hasText: "Copied" }).waitFor();
        assert.equal(await page.locator(".formats button:disabled:visible").count(), 2);
        await page
          .locator(".formats button")
          .evaluateAll((buttons: HTMLElement[]) => buttons.forEach((b) => b.click()));
        await page
          .locator("#opening .formats button:enabled", { hasText: "Copy Markdown" })
          .waitFor();
        assert.equal(await page.evaluate(() => window.copyCount), 1);
        assert.ok(
          (await page.evaluate(() => window.copied)).includes("Software Developer in Test")
        );
        assert.equal(
          await page.evaluate(() => window.copied),
          readFileSync("dist" + post + "article.md", "utf8")
        );
        assert.ok(
          await page.locator(".topline").evaluate((el: HTMLElement) => el.offsetHeight < 70)
        );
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
        const active = page.locator('.frame[aria-pressed="true"]');
        await active.click();
        await active.press("Enter");
        await active.press("Space");
        assert.equal(page.url(), host + "/");
        const photo = page.locator(".landscape-photo");
        assert.equal(await photo.getAttribute("href"), selected);
        await photo.click();
        await page.waitForURL(host + selected);
        await page.locator(".enhanced").waitFor();
        const id = selected!.split("#")[1];
        const current = page.locator(".album figure:not([hidden])");
        assert.equal(await current.getAttribute("id"), id);
        await page.keyboard.press("ArrowRight");
        await page.waitForFunction((previous) => location.hash !== "#" + previous, id);
        await page.goBack();
        await page.locator("#" + id + ":visible").waitFor();
        await page.goBack();
        await page.waitForURL(host + "/");
        assert.equal(
          await page.locator('.frame[aria-pressed="true"]').getAttribute("href"),
          selected
        );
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
        const gate = Promise.withResolvers<void>();
        await page.route("**/04_06.webp", async (route) => {
          await gate.promise;
          await route.fallback();
        });
        try {
          await page.goto(host + "/photos/coast-and-city/#frame-04-04");
          await page.waitForFunction(() =>
            ["03", "04", "05"].every(
              (id) =>
                document.querySelector<HTMLImageElement>("#frame-04-" + id + " img")!.naturalWidth >
                0
            )
          );
          // Navigate again as soon as the portrait starts fading away.
          await page.evaluate(() => {
            const next = document.querySelector<HTMLAnchorElement>(".pager a:last-child")!;
            const portrait = document.querySelector<HTMLElement>("#frame-04-04")!;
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

    await suite.test(
      "Mobile frames fit the photo and keep actions below a full-width caption",
      async (t) => {
        const page = await visit(browser, t, { width: 390, phone: true });
        await page.goto(host + "/photos/coast-and-city/");
        await settleType(page);
        const inspect = () =>
          page.locator(".album figure:not([hidden])").evaluate((frame) => {
            const box = (selector: string) =>
              frame.querySelector(selector)!.getBoundingClientRect();
            return {
              top: box(".enlarge").top,
              fits: Math.abs(box(".enlarge").height - box("img").height) < 1,
              fullWidth: Math.abs(box("figcaption").width - box("strong").width) < 1,
              stacked: box(".picture-links").top >= box("strong").bottom,
              targets: [...frame.querySelectorAll(".picture-links a")].every(
                (a) => a.getBoundingClientRect().height >= 44
              ),
            };
          });
        const first = await inspect();
        assert.deepEqual(first, {
          top: first.top,
          fits: true,
          fullWidth: true,
          stacked: true,
          targets: true,
        });
        await page.locator('.photo-index [href="#frame-04-04"]').click();
        await page.locator("#frame-04-04:not([hidden])").waitFor();
        assert.deepEqual(await inspect(), first);
      }
    );

    await suite.test(
      "Lightbox zoom, visible controls and browser Back share one viewer entry",
      async (t) => {
        const page = await visit(browser, t, { width: 390, phone: true });
        await page.goto(host + "/photos/on-the-ridge/");
        assert.equal(await page.locator(".photo-index img").count(), 8);
        await page.locator("#cottage .enlarge").click();
        const viewer = page.locator("#lightbox");
        await viewer.locator(".magnify").click();
        assert.ok(
          await viewer
            .locator(".viewport")
            .evaluate((el) => el.scrollWidth >= 2 * el.clientWidth && el.scrollLeft > 0)
        );
        await viewer.locator(".next").click();
        await page.locator("#saxer:not([hidden])").waitFor();
        assert.equal(await viewer.locator(".magnify").getAttribute("aria-pressed"), "false");
        assert.equal(await viewer.locator('[role="status"]').textContent(), "02 / 08");
        await page.goBack();
        await viewer.waitFor({ state: "hidden" });
        assert.equal(page.url(), host + "/photos/on-the-ridge/#saxer");
        await page.locator("#saxer .enlarge:focus").waitFor();
        await page.goForward();
        await viewer.waitFor();
        await viewer.locator(".previous").click();
        await page.locator("#cottage:not([hidden])").waitFor();
        await page.keyboard.press("Escape");
        await page.locator("#cottage .enlarge:focus").waitFor();
        await page.waitForFunction(() => !history.state?.lightbox && location.hash === "#cottage");
      }
    );

    await suite.test("Photo labels and actions stay anchored throughout the fade", async (t) => {
      const page = await visit(browser, t, { width: 320, reducedMotion: "no-preference" });
      await page.goto(host + "/photos/on-the-ridge/");
      await page.locator(".photo-index a[aria-current]").waitFor();
      await settleType(page);
      const positions = await page.evaluate(async () => {
        const sample = () => {
          const caption = document.querySelector<HTMLElement>(
            ".album figure:not([hidden]) figcaption"
          )!;
          return ["strong", "p", ".save"].flatMap((selector) => {
            const { x, y, width } = caption
              .querySelector<HTMLElement>(selector)!
              .getBoundingClientRect();
            return [x, y, width];
          });
        };
        // The next photo has no Instagram link. Check the transition itself
        // as well as the positions before and after the image decodes.
        const frames = new Set([JSON.stringify(sample())]);
        document.querySelector<HTMLAnchorElement>(".pager a:last-child")!.click();
        const deadline = performance.now() + 5000;
        do {
          // Sample consecutive animation frames in order.
          // oxlint-disable-next-line no-await-in-loop
          await new Promise(requestAnimationFrame);
          frames.add(JSON.stringify(sample()));
          if (performance.now() > deadline) throw new Error("Photo did not settle");
        } while (
          document.querySelector<HTMLElement>("#saxer")!.hidden ||
          document.querySelector<HTMLElement>("[data-outgoing]")
        );
        return [...frames];
      });
      assert.equal(positions.length, 1, JSON.stringify(positions));
    });

    await suite.test(
      "Desktop portrait and landscape frames keep gallery navigation in place",
      async (t) => {
        const page = await visit(browser, t, { width: 1366 });
        await page.goto(host + "/photos/coast-and-city/");
        const links = page.locator(".series-links");
        await page.locator(".enhanced .pager").waitFor();
        const top = await links.evaluate((el: HTMLElement) => el.offsetTop);
        const current = page.locator(".album figure:not([hidden]) img");
        const landscape = (img: HTMLImageElement) => img.width > img.height;
        assert.equal(await current.evaluate(landscape), true);
        await page.locator(".photo-index a").nth(4).click();
        await page.locator("#frame-04-04:not([hidden])").waitFor();
        assert.equal(await current.evaluate(landscape), false);
        assert.equal(await links.evaluate((el: HTMLElement) => el.offsetTop), top);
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
              const checkPage = async (path: string) => {
                await page.goto(host + path);
                await page.addScriptTag({ path: axe });
                const errors = await page.evaluate(async () => {
                  await document.fonts.ready;
                  const { violations } = await window.axe.run();
                  const issues: (
                    string | [string, import("axe-core").UnlabelledFrameSelector[]]
                  )[] = violations.map((v) => [v.id, v.nodes.map((n) => n.target)]);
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
