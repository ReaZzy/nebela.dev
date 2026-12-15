import { readFileSync } from "node:fs";
import { afterAll, beforeAll } from "vitest";
import { differs, oracleProperty, pass } from "@tanstack/oracles";
import { chromium, webkit, type Browser, type Page } from "playwright-core";
import { places } from "../src/content/places.ts";
import { galleries, pathFor } from "../src/utils/photos.ts";
import { host, post, root, serveBuild, settleType } from "./built-site.ts";

// These checks drive the compiled HTML, CSS and scripts in a real layout engine.
// A fresh context per history keeps storage, decoded images and navigation isolated.
let browser: Browser;
beforeAll(async () => {
  const engine = import.meta.env.MODE === "webkit" ? webkit : chromium;
  browser = await engine.launch();
}, 30000);
afterAll(async () => browser?.close());

async function withPage(run: (page: Page) => Promise<void>) {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 390, height: 844 },
  });
  const errors = await serveBuild(page);
  try {
    await run(page);
  } finally {
    await page.close();
  }
  if (errors.length) throw new Error(errors.join("\n"));
}

const sitemap = readFileSync(root + "/sitemap.xml", "utf8");
const routes = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => new URL(url).pathname);
const sizes = [
  [390, 844],
  [568, 320],
  [320, 568],
  [768, 1024],
  [1440, 900],
] as const;

oracleProperty({
  id: "responsive-pages",
  law: {
    statement:
      "Every public page keeps its heading, visible controls, selected landscape preview and complete album photograph inside their available space as the viewport changes.",
    authority:
      "The sitemap and 404 route, the gallery's shared stage and the site's native reflow requirement.",
    limits:
      "Measures settled layout. Does not compare moving weather, intentional thumbnail crops or hover magnification.",
  },
  histories: [...routes, "/404.html", "/?scene=glacier"],
  label: (path) => path,
  // All viewports must have an empty list of geometry violations.
  model: () => sizes.map(([width, height]) => ({ checkpoint: width + "x" + height, value: [] })),
  driver: (path, observe) =>
    withPage(async (page) => {
      await page.goto(host + path);
      // Resize the same document, including the switch between a phone and desktop layout.
      /* oxlint-disable no-await-in-loop */
      for (const [width, height] of sizes) {
        await page.setViewportSize({ width, height });
        await settleType(page);
        const issues = await page.evaluate(() => {
          const problems: string[] = [];
          const heading = document.querySelector("main h1")?.getBoundingClientRect();
          if (!heading?.width || !heading.height) problems.push("missing headline");
          else if (heading.left < -1 || heading.right > innerWidth + 1)
            problems.push("headline off screen");
          if (document.documentElement.scrollWidth > innerWidth + 1)
            problems.push("page overflows");
          const rail = document.querySelector(".rail");
          if (rail) {
            const strip = rail.getBoundingClientRect();
            const selected = rail.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
            if (!selected || selected.left < strip.left - 1 || selected.right > strip.right + 1)
              problems.push("selected landscape outside the strip");
          }
          for (const group of document.querySelectorAll(
            ".mast nav, .pager, .topline, .picture-links, .contact"
          )) {
            const controls = [...group.querySelectorAll<HTMLElement>("a,button")].filter(
              (el) => el.getClientRects().length && getComputedStyle(el).visibility === "visible"
            );
            for (const [i, el] of controls.entries()) {
              const a = el.getBoundingClientRect();
              const label = el.getAttribute("aria-label") || el.innerText;
              if (a.left < -1 || a.right > innerWidth + 1) problems.push(label + " off screen");
              for (const other of controls.slice(i + 1)) {
                const b = other.getBoundingClientRect();
                if (
                  Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
                  Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
                )
                  problems.push(label + " overlaps another action");
              }
            }
          }
          // Compare both rectangles, independently of the CSS used to size them.
          const album = document.querySelector(".album");
          if (album) {
            const images = album.querySelectorAll<HTMLImageElement>("figure:not([hidden]) img");
            if (images.length !== 1) problems.push("expected one active photo");
            for (const img of images) {
              const photo = img.getBoundingClientRect();
              const stage = img.parentElement!.getBoundingClientRect();
              if (
                !photo.width ||
                !photo.height ||
                photo.top < stage.top - 1 ||
                photo.bottom > stage.bottom + 1 ||
                photo.left < stage.left - 1 ||
                photo.right > stage.right + 1
              )
                problems.push(img.alt + " clipped by the stage");
            }
          }
          return problems;
        });
        observe(width + "x" + height, issues);
      }
      /* oxlint-enable no-await-in-loop */
    }),
  check: (_, trace, expected) => differs("viewport", "bounds", trace, expected) ?? pass,
  calibrations: [
    {
      name: "clipped image",
      law: "bounds",
      history: { enumerated: "/photos/on-the-ridge/" },
      corrupt: (trace) =>
        trace.map((entry, i) =>
          i === 1 ? { ...entry, value: ["photo clipped by the stage"] } : entry
        ),
    },
  ],
});

// Native focus can jump the thumbnail strip to its end before a smooth
// scroll even starts. Measure inside the key event, independent of frame rate.
oracleProperty({
  id: "shared-landscape",
  law: {
    statement:
      "End selects and focuses the last scene. Its thumbnail moves instantly only with reduced motion, and the shared URL reopens the same scene on reload.",
    authority: "The homepage's keyboard toolbar, motion preference and shareable scene parameter.",
    limits: "Checks the start and end of native scrolling on a narrow phone, without timing it.",
  },
  histories: ["no-preference", "reduce"] as const,
  label: (motion) => motion,
  model: (motion) => {
    const last = places.at(-1)!.id;
    return {
      progressAtKeydown: motion === "reduce" ? 1 : 0,
      focus: last,
      shared: last,
      restored: last,
    };
  },
  driver: (motion, observe) =>
    withPage(async (page) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto(host + "/?scene=" + places[0].id);
      await page.locator(".land[data-ready]:not([data-boot])").waitFor();
      const rail = page.locator(".rail");
      const sample = await rail.evaluateHandle((strip) => {
        const offsets = [strip.scrollLeft];
        strip.addEventListener("keydown", () => offsets.push(strip.scrollLeft), { once: true });
        return offsets;
      });
      await rail.locator('[aria-pressed="true"]').press("End");
      const [start, immediate] = await sample.jsonValue();
      await page.waitForFunction(() => {
        const strip = document.querySelector(".rail")!;
        return strip.scrollWidth - strip.clientWidth - strip.scrollLeft <= 1;
      });
      const end = await rail.evaluate((strip) => strip.scrollLeft);
      const focus = await rail.evaluate((strip) =>
        strip.querySelector(":focus")?.getAttribute("data-place")
      );
      const shared = new URL(page.url()).searchParams.get("scene");
      await page.reload();
      const restored = await page.locator(".land[data-ready]").getAttribute("data-art");
      observe("selection", {
        progressAtKeydown: end > start ? (immediate - start) / (end - start) : null,
        focus,
        shared,
        restored,
      });
    }),
  check: (_, trace, expected) => differs("selection", "scene", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "native focus skips the smooth scroll",
      law: "scene",
      history: { enumerated: "no-preference" },
      corrupt: ([entry]) => [
        { ...entry, value: { ...(entry.value as object), progressAtKeydown: 1 } },
      ],
    },
    {
      name: "reload returns to the original shared scene",
      law: "scene",
      history: { enumerated: "reduce" },
      corrupt: ([entry]) => [
        { ...entry, value: { ...(entry.value as object), restored: places[0].id } },
      ],
    },
  ],
});

const ridge = "/photos/on-the-ridge/";
const count = (index: number, total: number) =>
  [index + 1, total].map((n) => String(n).padStart(2, "0")).join(" / ");

// Each series starts on an escaped link to its final frame. A full lap in
// the lightbox must visit the published photos in order and wrap back to it.
oracleProperty({
  id: "album-frames",
  law: {
    statement:
      "The initial preview, visible photo, active thumbnail, pager, download and enlarged image agree with the shared link and every subsequent arrow press.",
    authority: "The public frame IDs, order and original photo URLs in the album catalogue.",
    limits:
      "Checks successful decodes with reduced motion. The recovery oracle injects HTTP failures.",
  },
  histories: galleries.map((album) => album.slug),
  label: (slug) => slug,
  resolve: (slug) => galleries.find((album) => album.slug === slug)!,
  model({ frames }) {
    // The catalogue is input to the build. Do not consult the pager or cursor.
    const last = frames.at(-1)!;
    return {
      initial: last.id,
      lap: [last, ...frames].map(({ id, alt, large }, i) => ({
        id,
        alt,
        download: large,
        enlarged: large,
        current: "#" + id,
        count: count(i ? i - 1 : frames.length - 1, frames.length),
        fits: true,
      })),
    };
  },
  driver: (album, observe) =>
    withPage(async (page) => {
      const last = album.frames.at(-1)!.id;
      const escaped = "%" + last.charCodeAt(0).toString(16) + last.slice(1);
      await page.goto(host + pathFor(album) + "#" + escaped);
      observe("initial", await page.locator(".album .initial").getAttribute("id"));
      await page.locator(".album figure:not([hidden]) .enlarge").click();
      let previous = "";
      // Wait for each new original to replace its preview before advancing.
      /* oxlint-disable no-await-in-loop */
      for (let i = 0; i <= album.frames.length; i++) {
        if (i) await page.keyboard.press("ArrowRight");
        await page.waitForFunction((lastId) => {
          const frame = document.querySelector(".album figure:not([hidden])");
          const image = document.querySelector<HTMLImageElement>("#lightbox[open] img");
          return (
            frame &&
            frame.id !== lastId &&
            image?.naturalWidth &&
            image.src === frame.querySelector<HTMLAnchorElement>(".enlarge")?.href
          );
        }, previous);
        const shot = await page.evaluate(() => {
          const frame = document.querySelector(".album figure:not([hidden])")!;
          const image = document.querySelector<HTMLImageElement>("#lightbox img")!;
          const rect = image.getBoundingClientRect();
          return {
            id: frame.id,
            alt: image.alt,
            download: frame.querySelector(".save")!.getAttribute("href"),
            enlarged: new URL(image.src).pathname,
            current: document.querySelector(".photo-index [aria-current]")!.getAttribute("href"),
            count: document.querySelector(".pager span")!.textContent,
            fits:
              rect.left >= -1 &&
              rect.top >= -1 &&
              rect.right <= innerWidth + 1 &&
              rect.bottom <= innerHeight + 1,
          };
        });
        previous = shot.id;
        observe("frame", shot);
      }
      /* oxlint-enable no-await-in-loop */
    }),
  check: (_, trace, expected) =>
    differs("initial", "fragment", trace[0].value, expected.initial) ??
    differs(
      "frame",
      "navigation",
      trace.slice(1).map((o) => o.value),
      expected.lap
    ) ??
    pass,
  calibrations: [
    {
      name: "escaped fragment defaults to the first photo",
      law: "fragment",
      history: { enumerated: "on-the-ridge" },
      corrupt: ([initial, ...rest]) => [{ ...initial, value: "cottage" }, ...rest],
    },
    {
      name: "stale lightbox after wrap",
      law: "navigation",
      history: { enumerated: "on-the-ridge" },
      corrupt: (trace) =>
        trace.map((entry, i) =>
          i === 2
            ? { ...entry, value: { ...(entry.value as object), enlarged: "/photos/glacier.jpg" } }
            : entry
        ),
    },
  ],
});

// Keyboard navigation replaces the figure, including its focused link.
// The pager stays in place and must keep focus.
oracleProperty({
  id: "album-keyboard",
  law: {
    statement:
      "Moving to the next photo keeps the same focused action when possible, falls back to the new figure for a missing action and leaves outside focus in place.",
    authority: "The album's advertised arrow key shortcuts and keyboard-accessible photo actions.",
    limits: "Checks focus after a successful frame change, outside the lightbox.",
  },
  histories: [
    { from: "#cottage .enlarge", to: "#saxer .enlarge" },
    { from: "#cottage .save", to: "#saxer .save" },
    { from: "#cottage a[rel]", to: "#saxer" },
    { from: "#cottage", to: "#saxer" },
    { from: "#steam a[rel]", to: "#evening a[rel]" },
    { from: ".pager a:last-child", to: ".pager a:last-child" },
  ],
  label: ({ from }) => from,
  model: () => true,
  driver: ({ from, to }, observe) =>
    withPage(async (page) => {
      const start = from.startsWith("#steam") ? "#steam" : "";
      await page.goto(host + ridge + start);
      await page.locator(from).focus();
      await page.keyboard.press("ArrowRight");
      await page.locator(start ? "#evening" : "#saxer").waitFor();
      observe(
        "focus",
        await page.evaluate((selector) => document.activeElement?.matches(selector), to)
      );
    }),
  check: (_, trace, expected) => differs("focus", "action", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "focus falls back to the document",
      law: "action",
      history: { enumerated: 0 },
      corrupt: ([entry]) => [{ ...entry, value: false }],
    },
  ],
});

// Escape and an arrow can land within the same closing fade. Keep the
// dialog's animation in progress until the new, underlying photo is ready.
oracleProperty({
  id: "lightbox-dismissal",
  law: {
    statement:
      "Closing returns focus to the current photograph even when another frame loads during dismissal. The original zoom timings apply only with motion enabled.",
    authority: "The lightbox's return link and its opening and closing animations in zoom.ts.",
    limits: "Controls the close animation's progress to reproduce the ordering without a timer.",
  },
  histories: ["no-preference", "reduce"] as const,
  label: (motion) => motion,
  model: (motion) => ({
    animations:
      motion === "reduce"
        ? []
        : [
            [200, "cubic-bezier(0.18, 0.75, 0.22, 1)"],
            [140, "cubic-bezier(0.4, 0, 1, 1)"],
          ],
    focus: true,
  }),
  driver: (motion, observe) =>
    withPage(async (page) => {
      await page.emulateMedia({ reducedMotion: motion });
      await page.goto(host + ridge);
      await page.locator("#cottage .enlarge").press("Enter");
      const dialog = page.locator("#lightbox");
      await dialog.waitFor();
      const animations = await dialog.evaluate((box) => {
        function timing(animation: Animation) {
          const { duration, easing } = animation.effect!.getTiming();
          return [duration, easing];
        }
        const opening = box.getAnimations().map(timing);
        box.querySelector("button")!.click();
        const closing = box.getAnimations();
        closing.forEach((animation) => animation.pause());
        return [...opening, ...closing.map(timing)];
      });
      await page.keyboard.press("ArrowRight");
      await page.locator("#saxer:not([hidden])").waitFor();
      await dialog.evaluate((box) => box.getAnimations().forEach((animation) => animation.play()));
      await dialog.waitFor({ state: "hidden" });
      const focus = await page.locator("#saxer .enlarge:focus").count();
      observe("closed", { animations, focus: focus === 1 });
    }),
  check: (_, trace, expected) => differs("closed", "return", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "return to the hidden previous photo",
      law: "return",
      history: { enumerated: "no-preference" },
      corrupt: ([entry]) => [{ ...entry, value: { ...(entry.value as object), focus: false } }],
    },
  ],
});

const failures = ["initial", "neighbor", "requested"] as const;
oracleProperty({
  id: "photo-recovery",
  law: {
    statement:
      "An image failure leaves a usable pager. Back restores the current count, and a retry decodes and selects the requested photo with the right count and download.",
    authority:
      "The album's Retry feedback, its linked initial photograph and speculative neighbor loading in gallery.ts.",
    limits: "Simulates one HTTP failure per history. Does not impose an automatic retry schedule.",
  },
  histories: failures,
  label: (stage) => stage,
  model(stage) {
    const index = stage === "neighbor" ? 1 : 2;
    const { id } = places[index];
    return {
      recovery:
        stage === "requested" ? { announced: "Retry", back: count(0, places.length) } : null,
      requests: 2,
      visible: id,
      current: "#" + id,
      count: count(index, places.length),
      loaded: true,
      download: "/photos/" + id + ".jpg",
    };
  },
  driver: (stage, observe) =>
    withPage(async (page) => {
      const id = stage === "neighbor" ? "saxer" : "steam";
      let requests = 0;
      await page.route("**/photos/" + id + "-small.webp", (route) =>
        ++requests === 1 ? route.fulfill({ status: 503, body: "unavailable" }) : route.fallback()
      );
      await page.goto(host + ridge + (stage === "initial" ? "#" + id : ""));
      // Keyboard activation should work without pointerenter doing another preload.
      const select = () =>
        page
          .locator('.photo-index [href="#' + id + '"]')
          .evaluate((a: HTMLAnchorElement) => a.click());
      let recovery = null;
      if (stage === "requested") {
        await select();
        const status = page.locator(".pager span");
        await status.filter({ hasText: "Retry" }).waitFor();
        const announced = await status.evaluate(
          (el) => el.getAttribute("aria-label") || el.textContent
        );
        await page.goBack();
        recovery = { announced, back: await status.textContent() };
      }
      const image = page.locator("#" + id + " img");
      await image.evaluate((img: HTMLImageElement) => img.decode().catch(() => {}));
      await select();
      await image.evaluate((img: HTMLImageElement) => img.decode().catch(() => {}));
      await settleType(page);
      const photo = await page.evaluate(() => {
        const frame = document.querySelector(".album figure:not([hidden])")!;
        return {
          visible: frame.id,
          current: document.querySelector(".photo-index [aria-current]")?.getAttribute("href"),
          count: document.querySelector(".pager span")?.textContent,
          loaded: frame.querySelector("img")!.naturalWidth > 0,
          download: frame.querySelector(".save")?.getAttribute("href"),
        };
      });
      observe("retry", { recovery, requests, ...photo });
    }),
  check: (_, trace, expected) =>
    differs("retry", "decoded photo", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "pager changes but the image stays broken",
      history: { enumerated: "requested" },
      law: "decoded photo",
      corrupt: ([entry]) => [{ ...entry, value: { ...(entry.value as object), loaded: false } }],
    },
  ],
});

// When walking back up the expanded contents the sticky title must not
// cover a focused link or fold button. Test the actual hit target under it.
oracleProperty({
  id: "reader-keyboard",
  law: {
    statement: "Each item reached by Shift+Tab in the Contents dialog is both focused and visible.",
    authority: "ReadingTools has a single keyboard-accessible outline with a sticky close button.",
    limits: "Checks keyboard focus in the compact reader, with layout settled and motion reduced.",
  },
  histories: [
    { width: 390, height: 600, scale: 1 },
    { width: 568, height: 320, scale: 1 },
    { width: 320, height: 568, scale: 2 },
  ],
  label: ({ width, height }) => width + "x" + height,
  model: () => [],
  driver: ({ width, height, scale }, observe) =>
    withPage(async (page) => {
      await page.setViewportSize({ width, height });
      await page.goto(host + post);
      await page.evaluate(
        (factor) => (document.documentElement.style.fontSize = 100 * factor + "%"),
        scale
      );
      await page.locator(".open-menu").click();
      await page
        .locator('#sections .fold[aria-expanded="false"]')
        .evaluateAll((buttons: HTMLElement[]) => buttons.forEach((b) => b.click()));
      await settleType(page);
      const controls = page.locator("#sections .outline :is(a,button)");
      await controls.last().focus();
      const hidden: string[] = [];
      // Move one stop at a time so each check runs after native focus scrolling.
      /* oxlint-disable no-await-in-loop */
      for (let i = (await controls.count()) - 2; i >= 0; i--) {
        await page.keyboard.press("Shift+Tab");
        const missed = await controls.nth(i).evaluate((el) => {
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return el === document.activeElement && el.contains(hit)
            ? null
            : el.getAttribute("aria-label") || el.textContent;
        });
        if (missed !== null) hidden.push(missed);
      }
      /* oxlint-enable no-await-in-loop */
      observe("obscured controls", hidden);
    }),
  check: (_, trace, expected) => differs("contents", "focus", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "heading hides the first link",
      law: "focus",
      history: { enumerated: 0 },
      corrupt: ([entry]) => [{ ...entry, value: ["Opening"] }],
    },
  ],
});

// Native fragment navigation decodes valid percent escapes. The enhanced
// reader must find the same destination, including on an in-page navigation.
oracleProperty({
  id: "reader-fragments",
  law: {
    statement:
      "A compact Contents link opens the outline on entry and on a same-page visit. Reloading after reading farther down preserves the reader's position, including with escaped links.",
    authority:
      "The public #contents link, article heading IDs and reload restoration in first-paint.ts.",
    limits: "Checks a compact viewport, a stable article layout and standard percent escapes.",
  },
  histories: [
    { hash: "#contents", menu: true },
    { hash: "#%63ontents", menu: true },
    { hash: "#being-a-sdet", menu: false },
    { hash: "#%62eing-a-sdet", menu: false },
    { hash: "#%", menu: false },
  ],
  label: ({ hash }) => hash,
  model: ({ menu }) => ({
    entry: menu,
    inPage: menu,
    back: false,
    forward: menu,
    restored: true,
    scrolling: "auto",
  }),
  driver: ({ hash }, observe) =>
    withPage(async (page) => {
      const link = host + post + hash;
      const menuOpen = () => page.locator("#sections").evaluate((el: HTMLDialogElement) => el.open);
      await page.goto(link);
      await settleType(page);
      const entry = await menuOpen();
      if (entry) await page.keyboard.press("Escape");
      const y = await page.evaluate(() => {
        scrollTo(0, document.documentElement.scrollHeight * 0.55);
        return scrollY;
      });
      await page.reload();
      await settleType(page);
      const position = await page.evaluate(() => ({
        y: scrollY,
        scrolling: history.scrollRestoration,
      }));
      if (await menuOpen()) await page.keyboard.press("Escape");
      await page.goto(host + post + "#main");
      await page.goto(link);
      await settleType(page);
      const inPage = await menuOpen();
      await page.goBack();
      await settleType(page);
      const back = await menuOpen();
      await page.goForward();
      await settleType(page);
      observe("link", {
        entry,
        inPage,
        back,
        forward: await menuOpen(),
        restored: y > 0 && Math.abs(y - position.y) <= 1,
        scrolling: position.scrolling,
      });
    }),
  check: (_, trace, expected) => differs("link", "destination", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "reload jumps back to the heading",
      law: "destination",
      history: { enumerated: 3 },
      corrupt: ([entry]) => [{ ...entry, value: { ...(entry.value as object), restored: false } }],
    },
  ],
});

// Paper is always white. Use the same page printed from light mode as
// the reference for secondary text, links and code blocks in dark mode.
oracleProperty({
  id: "print-theme",
  law: {
    statement: "The screen theme cannot change print ink, accents or the white paper under them.",
    authority: "The light color scheme and white paper in global.css's print rules.",
    limits:
      "Checks computed print colors only. Printer settings and downloadable PDFs are separate.",
  },
  histories: [
    "/",
    "/blog/",
    post,
    "/about/",
    "/cv/",
    "/photos/",
    "/photos/on-the-ridge/",
    "/404.html",
  ],
  label: (path) => path,
  model: () => ({ paper: ["rgb(255, 255, 255)", "rgb(255, 255, 255)"], changed: [] }),
  driver: (path, observe) =>
    withPage(async (page) => {
      const palette = () =>
        page.evaluate(() => {
          const body = getComputedStyle(document.body);
          const heading = getComputedStyle(document.querySelector("main h1")!);
          return {
            text: body.color,
            heading: heading.color,
            weight: heading.fontVariationSettings,
            stroke: heading.webkitTextStrokeWidth,
            secondary: body.getPropertyValue("--dim"),
            links: body.getPropertyValue("--fir"),
            code: body.getPropertyValue("--code"),
          };
        });
      await page.emulateMedia({ media: "print", colorScheme: "light" });
      await page.goto(host + path);
      const light = await palette();
      await page.emulateMedia({ media: "print", colorScheme: "dark" });
      await page.locator('html[data-theme="dark"]').waitFor({ state: "attached" });
      const dark = await palette();
      const changed = Object.keys(light).filter(
        (key) => light[key as keyof typeof light] !== dark[key as keyof typeof dark]
      );
      const paper = await page.evaluate(() =>
        [document.documentElement, document.body].map((el) => getComputedStyle(el).backgroundColor)
      );
      observe("print", { paper, changed });
    }),
  check: (_, trace, expected) => differs("print", "paper", trace[0].value, expected) ?? pass,
  calibrations: [
    {
      name: "light grey dates on white",
      law: "paper",
      history: { enumerated: "/cv/" },
      corrupt: ([entry]) => [
        { ...entry, value: { ...(entry.value as object), changed: ["secondary"] } },
      ],
    },
  ],
});

// An article offers the same export in multiple places. A successful retry
// anywhere must retire the previous error and any manual copy field.
oracleProperty({
  id: "markdown-retry",
  law: {
    statement:
      "Copy Markdown reports a failed fetch or selects the text if clipboard access is denied. Retrying from another export control clears all earlier feedback.",
    authority: "The shared copy state of the article header, sidebar and footer in Formats.astro.",
    limits: "Uses the built Markdown and a controlled clipboard.",
  },
  histories: ["network", "clipboard"] as const,
  label: (failure) => failure,
  model: (failure) => [
    { ready: true, status: true, selected: failure === "clipboard" },
    { copied: true, staleMessages: 0, manualFields: 0 },
  ],
  driver: (failure, observe) =>
    withPage(async (page) => {
      const desktop = failure === "clipboard";
      if (desktop) await page.setViewportSize({ width: 1440, height: 900 });
      else
        await page.route(
          "**/article.md",
          (route) => route.fulfill({ status: 503, body: "unavailable" }),
          { times: 1 }
        );
      await page.goto(host + post);
      await page.evaluate((deny) => {
        Object.defineProperty(navigator, "clipboard", {
          value: {
            async writeText(text: string) {
              if (deny) {
                deny = false;
                throw new DOMException("Denied", "NotAllowedError");
              }
              window.copied = text;
            },
          },
        });
      }, failure === "clipboard");
      const first = page.locator(desktop ? ".way .formats" : "#opening .formats");
      await first.locator("button").click();
      await first.locator('[role="status"]:not(:empty)').waitFor({ state: "attached" });
      observe(
        "failed",
        await first.evaluate((group) => {
          const field = group.querySelector("textarea")!;
          return {
            ready: !group.querySelector("button")!.disabled,
            status: !!group.querySelector('[role="status"]')!.textContent,
            selected:
              !field.hidden &&
              field === document.activeElement &&
              field.selectionStart === 0 &&
              field.selectionEnd === field.value.length &&
              field.value.startsWith("# "),
          };
        })
      );
      await page.locator(desktop ? "#opening .formats button" : ".after .formats button").click();
      await page.waitForFunction(() => !!window.copied);
      observe(
        "retry",
        await page.evaluate(
          (markdown) => ({
            copied: window.copied === markdown,
            staleMessages: document.querySelectorAll('.formats [role="status"]:not(:empty)').length,
            manualFields: document.querySelectorAll(".formats textarea:not([hidden])").length,
          }),
          readFileSync(root + post + "article.md", "utf8")
        )
      );
    }),
  check: (_, trace, expected) =>
    differs(
      "copy",
      "feedback",
      trace.map((entry) => entry.value),
      expected
    ) ?? pass,
  calibrations: [
    {
      name: "manual field remains after success",
      history: { enumerated: "clipboard" },
      law: "feedback",
      corrupt: ([error, retry]) => [
        error,
        { ...retry, value: { ...(retry.value as object), manualFields: 1 } },
      ],
    },
  ],
});
