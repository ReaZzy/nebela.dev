import sharp from "sharp";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync, globSync } from "node:fs";
import { JSDOM, VirtualConsole } from "jsdom";
import { Readability } from "@mozilla/readability";
import { unzipSync, strFromU8 } from "fflate";
import { PDFDocument, PDFDict, PDFString, PDFHexString, PDFName } from "pdf-lib";

const host = "https://nebela.dev";
const post = "/blog/fe-sdet-fe-here-is-why/";
const read = (path: string) => readFileSync("dist" + path);
const json = (path: string) => JSON.parse(read(path).toString());
const parse = (source: string | Uint8Array, url = host, contentType = "text/html") =>
  new JSDOM(source.toString(), {
    url,
    contentType,
    virtualConsole: new VirtualConsole(),
  }).window.document;
const xml = (source: string | Uint8Array) => parse(source, host, "application/xml");
const urls = [...xml(read("/sitemap.xml")).querySelectorAll("loc")].map(
  (loc) => new URL(loc.textContent)
);
const pages = new Map(
  urls.map((url) => [url.pathname, parse(read(url.pathname + "index.html"), url.href)])
);
const reader = pages.get(post)!;
const headline = reader.querySelector<HTMLElement>("h1")!.textContent.trim();
const find = <T extends HTMLElement = HTMLElement>(doc: ParentNode, selector: string) => [
  ...doc.querySelectorAll<T>(selector),
];
const text = (el: Element) => el.textContent.replace(/\s+/g, " ").trim();
const byline = /Maksym Nebela/i;
const opening = "Have you ever been afraid to SSH";
const ending = "Thank you for reading!";
const note = "Software Developer in Test";

test("Every page ships its initial styles and full-screen viewport in the head", () => {
  for (const [path, doc] of [...pages, ["/404.html", parse(read("/404.html"))] as const]) {
    assert.match(
      doc.head.querySelector<HTMLMetaElement>('meta[name="viewport"]')!.content,
      /viewport-fit=cover/,
      path
    );
    assert.equal(doc.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]').length, 0, path);
    assert.match(doc.head.textContent, /safe-area-inset-bottom/, path);
    assert.match(doc.head.textContent, /safe-area-inset-top/, path);
  }
});

test("Pages preload native fonts without parser-blocking font scripts", () => {
  for (const [path, doc] of [...pages, ["/404.html", parse(read("/404.html"))] as const]) {
    assert.equal(doc.querySelector<HTMLElement>('script[src^="/fonts/"]'), null, path);
    const fonts = [...doc.querySelectorAll<HTMLLinkElement>('link[rel="preload"][as="font"]')];
    assert.equal(fonts.length, 1, path);
    const inline = [...doc.head.textContent.matchAll(/data:font\/woff2;base64,([\w+/=]+)/g)];
    assert.equal(inline.length, doc.body.classList.contains("reader") ? 1 : 2, path);
    const mono = new URL(fonts[0].href).pathname;
    assert.match(mono, /^\/_astro\/geist-mono-latin\.[\w-]+\.woff2$/, path);
    assert.ok(doc.head.textContent.includes(mono), "Preload the same URL used by CSS on " + path);
    const bytes = inline.reduce((sum, [, data]) => sum + Buffer.byteLength(data, "base64"), 0);
    assert.ok(bytes + read(mono).length < 38 * 1024, "First-paint WOFF2 budget on " + path);
    for (const font of fonts) {
      assert.ok(font.hasAttribute("crossorigin"), path);
      assert.equal(font.type, "font/woff2", path);
    }
  }
});

test("Each page preloads its static module imports once and leaves fallbacks on demand", () => {
  for (const [path, doc] of [...pages, ["/404.html", parse(read("/404.html"))] as const]) {
    const scripts = doc.querySelectorAll<HTMLScriptElement>('script[type="module"][src]');
    const expected = new Set<string>();
    for (const script of scripts) {
      const js = read(new URL(script.src).pathname).toString();
      for (const [, file] of js.matchAll(/\b(?:from|import)\s*["'](\.\/[^"']+\.js)["']/g)) {
        expected.add(new URL(file, script.src).pathname);
      }
    }
    const links = [...doc.head.querySelectorAll<HTMLLinkElement>('link[rel="modulepreload"]')];
    const actual = links.map((link) => new URL(link.href).pathname);
    assert.deepEqual(actual.sort(), [...expected].sort(), path);
    for (const file of actual) assert.ok(existsSync("dist" + file), file);
  }
});

test("Only landscape pages start a renderer, before the inline font data", () => {
  for (const [path, doc] of [...pages, ["/404.html", parse(read("/404.html"))] as const]) {
    const head = doc.head.innerHTML;
    const worker = head.match(/\/_astro\/renderer\.worker[-.][\w-]+\.js/);
    assert.equal(!!worker, !!doc.querySelector(".land"), path);
    if (!worker) continue;
    assert.ok(existsSync("dist" + worker[0]), path);
    assert.ok(head.indexOf(worker[0]) < head.indexOf("data:font/woff2;base64,"), path);
  }
});

test("Only photographs get the long photo cache lifetime, once per file", () => {
  const rules = [
    ...read("/_headers")
      .toString()
      .matchAll(/^(\/\S+)\n +Cache-Control: .*max-age=31536000/gm),
  ].map(([, pathname]) => new URLPattern({ pathname }));
  const matches = (path: string) => rules.filter((rule) => rule.test(host + path)).length;
  for (const path of pages.keys()) {
    if (path.startsWith("/photos/")) assert.equal(matches(path), 0, path);
  }
  const photos = globSync("dist/photos/**/*.{jpg,webp}");
  assert.ok(photos.length);
  for (const file of photos) assert.equal(matches(file.slice(4)), 1, file);
});

test("Social card labels stay inside the right gutter", async () => {
  const cards = globSync("dist/og/**/*.png");
  assert.ok(cards.length > 0);
  await Promise.all(
    cards.map(async (file) => {
      // Check the rendered ink, including labels that could disappear past the canvas.
      const { data, info } = await sharp(file)
        .extract({ left: 600, top: 40, width: 600, height: 60 })
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true });
      let right = -1;
      for (let i = 0; i < data.length; i++) {
        if (data[i] < 160) right = Math.max(right, i % info.width);
      }
      const gutter = info.width - right - 1;
      assert.ok(gutter >= 74 && gutter <= 84, `${file} has a ${gutter}px label gutter`);
    })
  );
});

test("Every sitemap entry is a complete page with working local links and unique fragments", () => {
  assert.equal(pages.size, urls.length);
  for (const [path, doc] of pages) {
    assert.equal(doc.documentElement.lang, "en");
    assert.equal(doc.querySelector<HTMLLinkElement>('link[rel="canonical"]')!.href, host + path);
    assert.equal(doc.querySelectorAll("main").length, 1, path);
    assert.equal(doc.querySelectorAll<HTMLElement>("h1").length, 1, path);
    assert.ok(doc.querySelector<HTMLMetaElement>('meta[name="description"]')!.content.trim());
    assert.equal(doc.querySelector<HTMLAnchorElement>(".skip")!.hash, "#main");
    const ids = find(doc, "[id]").map((el) => el.id);
    assert.equal(ids.length, new Set(ids).size, path);
    const schema = JSON.parse(
      doc.querySelector<HTMLElement>('script[type="application/ld+json"]')!.textContent
    );
    assert.ok(schema["@type"]);
    const image = doc.querySelector<HTMLMetaElement>('meta[property="og:image"]')!.content;
    const refs = find<HTMLAnchorElement | HTMLLinkElement | HTMLImageElement | HTMLScriptElement>(
      doc,
      "a[href],link[href],img[src],script[src]"
    ).map((el) => ("href" in el ? el.href : el.src));
    for (const ref of [image, ...refs]) {
      const url = new URL(ref);
      if (url.origin !== host) continue;
      const target = pages.get(url.pathname)!;
      if (url.pathname.endsWith("/")) assert.ok(target, path + " → " + ref);
      else assert.ok(existsSync("dist" + decodeURIComponent(url.pathname)), path + " → " + ref);
      if (target && url.hash)
        assert.ok(target.getElementById(decodeURIComponent(url.hash.slice(1))), path + " → " + ref);
    }
    for (const img of find<HTMLImageElement>(doc, "img"))
      assert.ok(img.hasAttribute("alt"), img.src);
  }
});

test("Links use one trailing external icon and back links start with a left arrow", () => {
  for (const [path, doc] of pages) {
    for (const link of find<HTMLAnchorElement>(doc, "a[href]")) {
      const url = new URL(link.href);
      const external = ["http:", "https:", "mailto:"].includes(url.protocol) && url.origin !== host;
      const icons = find(link, ".icon.external");
      assert.equal(icons.length, Number(external), path + " → " + link.href);
      if (external) {
        assert.equal(icons[0].getAttribute("aria-hidden"), "true");
        assert.ok(link.textContent.trim());
        assert.equal(link.querySelector<HTMLElement>("svg:last-child"), icons[0]);
        assert.equal(link.target, "");
      }
    }
    for (const link of find<HTMLAnchorElement>(doc, ".return, .series-links a:first-child")) {
      assert.ok(link.firstElementChild!.matches(".icon.back"));
      assert.equal(link.firstChild!.textContent!.trim(), "");
    }
  }
});

test("Home and Writing link to the same latest post without embedding its body", () => {
  const home = pages.get("/")!;
  const writing = pages.get("/blog/")!;
  assert.equal(text(home.querySelector<HTMLElement>(".kicker")!), "Latest");
  assert.equal(text(home.querySelector<HTMLElement>(".action")!), "Read");
  assert.equal(text(writing.querySelector<HTMLElement>("h1")!), "Writing");
  assert.equal(
    home.querySelector<HTMLAnchorElement>(".read")!.href,
    writing.querySelector<HTMLAnchorElement>(".posts h2 a")!.href
  );
  assert.equal(
    text(home.querySelector<HTMLElement>("h1")!),
    text(writing.querySelector<HTMLElement>(".posts h2")!)
  );
  for (const doc of [home, writing]) {
    assert.ok(!text(doc.body).includes(ending));
    assert.ok(!text(doc.body).includes(opening));
    assert.doesNotMatch(text(doc.body), /\bessays?\b/i);
  }
});

test("Posts without illustrations use their social card in both JSON-LD editions", () => {
  for (const [path, doc] of pages) {
    if (!doc.querySelector("article .prose") || doc.querySelector("article .prose img")) continue;
    const card = doc.querySelector<HTMLMetaElement>('meta[property="og:image"]')!.content;
    const schema = JSON.parse(
      doc.querySelector<HTMLElement>('script[type="application/ld+json"]')!.textContent
    );
    assert.deepEqual(schema.image, [card], path);
    assert.deepEqual(json(path + "article.json").image, [card], path);
  }
});

test("Reader shows publication date and reading time, with authorship only in metadata", () => {
  const body = reader.body.cloneNode(true) as HTMLElement;
  find(body, "script,style").forEach((el) => el.remove());
  assert.doesNotMatch(text(body), byline);
  assert.doesNotMatch(text(body), /\bessays?\b/i);
  assert.equal(reader.title, headline + " | Maksym Nebela");
  assert.equal(reader.querySelector<HTMLElement>(".signature"), null);
  assert.ok(reader.querySelector<HTMLAnchorElement>('.after a[href="https://x.com/maksymnebela"]'));
  assert.equal(reader.querySelector<HTMLTimeElement>(".stamp time")!.dateTime, "2026-01-16");
  assert.match(text(reader.querySelector<HTMLElement>(".stamp span")!), /^\d+ min read$/);
  for (const h of find(reader, "article h2,article h3,article h4")) {
    assert.ok(h.id);
    if (h.id !== "footnotes")
      assert.equal(h.querySelector<HTMLAnchorElement>(".permalink")!.hash, "#" + h.id);
    if (h.tagName !== "H4")
      assert.ok(reader.querySelector<HTMLAnchorElement>(`.outline a[href="#${h.id}"]`));
  }
  for (const id of [
    "how-why-i-switched-to-sdet",
    "have-meaningful-error-messages",
    "good",
    "bad",
    "also-bad",
    "good",
    "coming-back",
    "ref-1",
    "note-1",
  ]) {
    assert.ok(reader.getElementById(id), id);
  }
});

test("Readability extracts all examples, captions, notes and the ending exactly once", () => {
  const parsed = new Readability(reader.cloneNode(true) as Document).parse()!;
  assert.equal(parsed.title, headline);
  assert.ok(parsed.byline && parsed.content && parsed.textContent);
  assert.match(parsed.byline, byline);
  assert.equal(parsed.publishedTime, "2026-01-16");
  const content = parse(parsed.content);
  for (const selector of ["h2", "h3", "h4", "figcaption", "pre code", "img"]) {
    assert.equal(
      find(content, selector).length,
      find(reader, "article " + selector).length,
      selector
    );
  }
  assert.equal(find(content, "button,nav,dialog,.formats,.way").length, 0);
  for (const part of [opening, note, ending])
    assert.equal(parsed.textContent.split(part).length, 2, part);
});

test("Both feeds and the Markdown and JSON editions preserve the story and illustrations", () => {
  const rss = xml(read("/rss.xml"));
  const item = find(rss, "item").find((el) => text(el.querySelector("guid")!) === host + post);
  assert.ok(item);
  const html = item.getElementsByTagNameNS("http://purl.org/rss/1.0/modules/content/", "encoded")[0]
    .textContent;
  const entry = json("/feed.json").items.find((i: { id: string }) => i.id === host + post);
  const structured = json(post + "article.json");
  const markdown = read(post + "article.md").toString();
  assert.equal(html, entry.content_html);
  assert.equal(entry.content_text, structured.articleBody);
  assert.equal(entry.url, structured.url);
  assert.equal(entry.title, headline);
  assert.equal(structured.headline, headline);
  assert.ok(markdown.startsWith("# " + headline + "\n"));
  assert.doesNotMatch(markdown, byline);
  for (const body of [markdown, entry.content_text, html]) {
    for (const part of [opening, note, ending]) assert.equal(body.split(part).length, 2, part);
  }
  const doc = parse(html);
  assert.equal(find(doc, "pre code").length, 3);
  assert.equal(find(doc, "figure img").length, 3);
  for (const node of find(doc, "img,a")) {
    assert.match(node.getAttribute("src") ?? node.getAttribute("href") ?? "", /^https?:\/\//);
  }
});

test("The e-book is self-contained and the PDF offers tags and bookmarks", async () => {
  const files = unzipSync(read(post + "article.epub"));
  assert.equal(Object.keys(files)[0], "mimetype");
  assert.equal(strFromU8(files.mimetype), "application/epub+zip");
  const book = (path: string) => xml(strFromU8(files[path]));
  const opf = book("META-INF/container.xml").querySelector("rootfile")!.getAttribute("full-path")!;
  for (const item of find(book(opf), "manifest item"))
    assert.ok(files["EPUB/" + item.getAttribute("href")]);
  const doc = book("EPUB/article.xhtml");
  assert.equal(text(doc.querySelector<HTMLElement>("h1")!), headline);
  assert.doesNotMatch(text(doc.querySelector("article")!), byline);
  assert.equal(find(doc, "pre").length, 3);
  for (const img of find<HTMLImageElement>(doc, "img"))
    assert.ok(files["EPUB/" + img.getAttribute("src")]);
  for (const a of find(book("EPUB/nav.xhtml"), "a"))
    assert.ok(doc.getElementById(a.getAttribute("href")!.split("#")[1]));
  const pdf = await PDFDocument.load(read(post + "article.pdf"));
  assert.equal(pdf.getTitle(), headline);
  for (const key of ["StructTreeRoot", "Outlines"]) assert.ok(pdf.catalog.has(PDFName.of(key)));
});

test("All photos are discoverable before running scripts and every series retains the credit", () => {
  const albums = find<HTMLAnchorElement>(pages.get("/photos/")!, ".series-grid a");
  assert.ok(albums.length >= 11);
  let frames = 0;
  for (const path of ["/photos/", ...albums.map((link) => link.pathname)]) {
    const doc = pages.get(path)!;
    assert.equal(text(doc.querySelector<HTMLElement>(".credit span")!), "Photos by me");
    assert.equal(doc.querySelector<HTMLAnchorElement>(".credit a")!.pathname, "/about/");
    const figures = find(doc, ".album figure");
    assert.equal(figures.length, find(doc, ".photo-index a").length);
    for (const figure of figures) {
      assert.ok(figure.querySelector<HTMLImageElement>("img")!.alt.trim());
      assert.equal(
        figure.querySelector<HTMLAnchorElement>("a.enlarge")!.href,
        figure.querySelector<HTMLAnchorElement>("a[download]")!.href
      );
      assert.ok(!figure.hidden);
      frames++;
    }
  }
  assert.ok(frames >= 79);
});

test("About and CV agree on employment dates and contact links", () => {
  const about = pages.get("/about/")!;
  const cv = pages.get("/cv/")!;
  assert.deepEqual(find(about, ".intro .contact a").map(text), [
    "Email me",
    "View CV",
    "GitHub",
    "LinkedIn",
  ]);
  assert.equal(about.querySelector("footer"), null);
  const dates = (doc: Document) => find<HTMLTimeElement>(doc, "main time").map((el) => el.dateTime);
  assert.ok(dates(about).length > 0);
  assert.deepEqual(dates(cv), dates(about));
});

test("The website and the CV download use the same LinkedIn profile", async () => {
  const about = pages.get("/about/")!;
  const profile = about.querySelector<HTMLAnchorElement>('a[href*="linkedin.com/in/"]')!.href;
  assert.equal(profile, "https://www.linkedin.com/in/maksym-nebela/");
  assert.equal(
    pages.get("/cv/")!.querySelector<HTMLAnchorElement>('.contact a[href*="linkedin.com/in/"]')!
      .href,
    profile
  );
  for (const doc of pages.values()) {
    for (const link of find<HTMLAnchorElement>(doc, 'a[href*="linkedin.com/in/"]'))
      assert.equal(link.href, profile);
    assert.equal(doc.querySelector<HTMLAnchorElement>('a[href^="tel:"]'), null);
  }
  const pdf = await PDFDocument.load(read("/cv.pdf"));
  const pdfUrls = pdf.getPages().flatMap((page) =>
    (page.node.Annots()?.asArray() ?? []).map((ref) => {
      const action = pdf.context.lookup(ref, PDFDict).lookupMaybe(PDFName.of("A"), PDFDict);
      return action?.lookupMaybe(PDFName.of("URI"), PDFString, PDFHexString)?.decodeText() ?? "";
    })
  );
  const profiles = pdfUrls.filter((url) => url.includes("linkedin.com/in/"));
  assert.ok(profiles.length > 0);
  assert.ok(profiles.every((url) => url === profile));
  assert.ok(!pdfUrls.some((url) => url.startsWith("tel:")));
});

test("Published section links and drawing URLs survive the site migration", () => {
  for (const id of [
    "how-why-i-switched-to-sdet",
    "being-a-sdet",
    "fighting-for-visibility",
    "how-to-achieve-higher-visibility",
    "pragmatic-approach-to-tests",
    "sdet-should-be-resilient",
    "reduce-friction",
    "have-meaningful-error-messages",
    "bad",
    "also-bad",
    "good",
    "coming-back",
    "the-decision",
    "the-move",
    "conclusion",
  ]) {
    assert.ok(reader.getElementById(id), post + "#" + id);
  }
  const redirects = read("/_redirects").toString().trim().split(/\r?\n/);
  for (const [original, target] of [
    ["/_astro/responsibility.O008FoOm.png", "/writing/pipeline.png"],
    ["/_astro/resilient-sdet.B5A7eiGV.png", "/writing/testing.png"],
  ]) {
    assert.ok(redirects.includes(original + " " + target + " 301"), original);
    assert.ok(existsSync("dist" + target), target);
  }
});

test("Each scene has a clean photograph and silhouette, plus a responsive first paint", () => {
  const home = pages.get("/")!;
  const frames = find(home, ".rail [data-place]").map((frame) => frame.dataset.place);
  assert.equal(home.querySelector<HTMLElement>(".land")!.dataset.art, frames[0]);
  for (const id of frames) {
    const original = read("/photos/" + id + ".jpg");
    const wash = read("/photos/" + id + "-small.webp");
    assert.equal(original.readUInt16BE(), 0xffd8);
    assert.equal(wash.toString("ascii", 8, 12), "WEBP");
    assert.ok(wash.length < original.length / 3, id + " landscape transfer budget");
    assert.equal(read("/scenes/" + id + ".png").toString("ascii", 1, 4), "PNG");
  }
  for (const variant of ["wide", "wide-dark", "phone", "phone-dark"]) {
    assert.equal(read("/scenes/cottage-" + variant + ".webp").toString("ascii", 8, 12), "WEBP");
  }
});

test("Static hosting has a self-contained 404 route without canonical metadata", () => {
  const page = parse(read("/404.html"), host + "/missing/nested/page");
  assert.equal(page.querySelector<HTMLMetaElement>('meta[name="robots"]')!.content, "noindex");
  assert.equal(
    page.querySelector<HTMLMetaElement>('link[rel="canonical"],meta[property="og:url"]'),
    null
  );
  assert.equal(page.querySelector<HTMLAnchorElement>("main a")!.href, host + "/");
  assert.ok(!existsSync("dist/_worker.js"));
});

test("Catalogue previews preserve the tile ratio and reduce image bytes", async () => {
  const catalogue = pages.get("/photos/")!;
  const covers = find<HTMLImageElement>(catalogue, ".series-grid img");
  const preloads = find(catalogue.head, 'link[rel="preload"][as="image"]');
  assert.deepEqual(
    preloads.map((link) => [link.getAttribute("imagesrcset"), link.getAttribute("imagesizes")]),
    covers
      .filter((img) => img.getAttribute("fetchpriority") === "high")
      .map((img) => [img.srcset, img.sizes])
  );
  await Promise.all(
    covers.map(async (image) => {
      const album = pages.get(image.closest("a")!.pathname)!;
      const original = read(
        new URL(album.querySelector<HTMLImageElement>(".album figure img")!.src).pathname
      );
      const preview = read(new URL(image.src).pathname);
      assert.ok(preview.length < original.length, image.src);
      await Promise.all(
        image.srcset.split(", ").map(async (candidate) => {
          const [path, descriptor] = candidate.split(" ");
          const { width, height, format } = await sharp(read(path)).metadata();
          assert.equal(format, "webp");
          assert.equal(width + "w", descriptor);
          assert.equal(width * 2, height * 3);
        })
      );
    })
  );
});
