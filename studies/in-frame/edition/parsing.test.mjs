import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { Readability, isProbablyReaderable } from "@mozilla/readability";
import { author, bytes, canonical, date, home, pictures, read, title } from "./story.mjs";

const output = (file) => read("dist/" + file);
const clean = (text) => text.replace(/\s+/gu, " ").trim();
const text = (element) => clean(element.textContent);
const contents = (document, query) => Array.from(document.querySelectorAll(query), text);
const parse = (html) =>
  new JSDOM(html, { url: canonical, virtualConsole: new VirtualConsole() }).window.document;

for (const file of ["article.html", "essay.html", "index.html"]) {
  test(
    file + " exposes the complete article to Mozilla Readability without executing scripts",
    () => {
      const doc = parse(output(file));
      const article = doc.querySelector("article");
      assert.equal(doc.querySelectorAll("article").length, 1);
      assert.equal(article.closest("[hidden], [inert]"), null);
      assert.equal(doc.documentElement.lang, "en");
      assert.equal(text(article.querySelector("h1")), title);
      assert.equal(article.querySelector("time").dateTime, date);
      assert.equal(
        new Set([...doc.querySelectorAll("[id]")].map((e) => e.id)).size,
        doc.querySelectorAll("[id]").length
      );
      for (const link of doc.querySelectorAll('#edition a[href^="#"]')) {
        assert.ok(doc.getElementById(link.hash.slice(1)), "Broken destination " + link.hash);
      }
      for (const [mime, name] of [
        ["text/markdown", "article.md"],
        ["application/ld+json", "article.json"],
        ["application/rss+xml", "feed.xml"],
        ["application/feed+json", "feed.json"],
        ["application/epub+zip", "essay.epub"],
        ["application/pdf", "essay.pdf"],
      ]) {
        const link = doc.head.querySelector(`link[rel="alternate"][type="${mime}"]`);
        assert.equal(link?.getAttribute("href"), name);
        assert.ok(output(name).length);
      }

      assert.ok(isProbablyReaderable(doc));
      const parsed = new Readability(doc.cloneNode(true)).parse();
      assert.equal(parsed.title, title);
      assert.equal(parsed.byline, author);
      assert.equal(parsed.publishedTime, date);
      const extracted = parse(parsed.content);
      const body = extracted.body;
      const blocks = "h2,h3,h4,p,li,pre,figcaption";
      assert.deepEqual(contents(body, blocks), contents(article, blocks));
      assert.deepEqual(
        [...body.querySelectorAll("img")].map((image) => image.alt),
        pictures.map((picture) => picture.alt)
      );
      assert.equal(body.querySelectorAll("pre code").length, 3);
      assert.ok(body.querySelector("#note-1 a"));
      assert.ok(body.querySelector("#ref-1"));
      assert.equal(body.querySelectorAll("button, form, nav, textarea, select, dialog").length, 0);
      assert.doesNotMatch(text(body), /Copy Markdown|Next series|Next character|Skip to essay/);
      extracted.defaultView.close();
      doc.defaultView.close();
    }
  );
}

test("RSS, JSON Feed, and the standalone article contain the same writing", () => {
  const xml = new JSDOM(output("feed.xml"), { contentType: "application/xml" }).window.document;
  const item = xml.querySelector("rss[version='2.0'] > channel > item");
  assert.ok(item);
  assert.equal(text(item.querySelector("title")), title);
  assert.equal(text(item.querySelector("guid")), canonical);
  assert.equal(
    text(item.getElementsByTagNameNS("http://purl.org/dc/elements/1.1/", "creator")[0]),
    author
  );
  const html = item.getElementsByTagNameNS("http://purl.org/rss/1.0/modules/content/", "encoded")[0]
    .textContent;
  const feed = JSON.parse(output("feed.json"));
  const [entry] = feed.items;
  assert.equal(feed.version, "https://jsonfeed.org/version/1.1");
  assert.equal(feed.home_page_url, home);
  assert.equal(feed.authors[0].name, author);
  assert.equal(entry.id, canonical);
  assert.equal(entry.title, title);
  assert.equal(entry.date_published, new Date(text(item.querySelector("pubDate"))).toISOString());
  assert.equal(entry.content_html, html);
  assert.match(entry.content_text, /\n\nFootnotes\n\n1\. Software development engineer/);
  const full = parse(output("article.html"));
  const fragment = parse(html);
  const prose = full.querySelector(".prose");
  for (const query of ["p", "h2, h3, h4", "pre", "figcaption"]) {
    assert.deepEqual(contents(fragment, query), contents(prose, query));
  }
  assert.equal(fragment.querySelectorAll("script, style, form, iframe").length, 0);
  assert.deepEqual(
    [...fragment.images].map((image) => image.src),
    pictures.map((entry) => entry.src)
  );
  for (const element of fragment.querySelectorAll("a[href], img[src]")) {
    assert.match(element.getAttribute("href") || element.getAttribute("src"), /^https:\/\//);
  }
  const ld = JSON.parse(output("article.json"));
  assert.equal(ld["@type"], "BlogPosting");
  assert.equal(ld.url, entry.url);
  assert.equal(ld.author.name, author);
  assert.ok(entry.content_text.startsWith(ld.articleBody));
  for (const code of contents(prose, "pre")) assert.ok(ld.articleBody.includes(code));
  for (const picture of pictures) assert.ok(ld.articleBody.includes(picture.alt));
  for (const doc of [xml, full, fragment]) doc.defaultView.close();
});

test("All writing exposes a native article link, essay downloads and feed discovery", () => {
  const page = parse(output("blog.html"));
  const doc = parse(output("article.html"));
  assert.equal(page.querySelectorAll("main").length, 1);
  assert.equal(text(page.querySelector("h1")), "All writing");
  const entry = page.querySelector(".entry");
  assert.equal(entry.querySelector("time").dateTime, date);
  const headline = entry.querySelector("h2 a");
  assert.equal(text(headline), title);
  assert.equal(headline.getAttribute("href"), "article.html");
  assert.equal(entry.querySelectorAll('nav, a[href*="#"]').length, 0);
  assert.deepEqual(
    Array.from(entry.querySelectorAll("a[download]"), (a) => a.getAttribute("href")),
    ["essay.epub", "essay.pdf"]
  );
  assert.equal(text(entry.querySelector("button.copy-md")), "Copy Markdown");
  assert.equal(entry.querySelector(".manual textarea").value, output("article.md"));
  assert.equal(page.querySelectorAll('a[href$=".md"]').length, 0);
  assert.deepEqual(
    Array.from(page.head.querySelectorAll('link[rel="alternate"]'), (a) => a.getAttribute("href")),
    ["feed.xml", "feed.json"]
  );
  const data = JSON.parse(page.querySelector('script[type="application/ld+json"]').textContent);
  assert.equal(data.author.name, author);
  assert.equal(data.blogPost[0].url, canonical);
  for (const d of [page, doc]) d.defaultView.close();
});

test("Every public URL includes its Ridgeline card before any JavaScript runs", () => {
  const cases = [
    ["index.html", home, "home"],
    ["blog/index.html", home + "blog/", "blog"],
    ["blog/fe-sdet-fe-here-is-why/index.html", canonical, "article"],
    ["photos/index.html", home + "photos/", "photos"],
    ["about/index.html", home + "about/", "about"],
    ["essay.html", canonical, "article"],
    ["article.html", canonical, "article"],
    ["blog.html", home + "blog/", "blog"],
  ];
  for (const [file, url, id] of cases) {
    const doc = parse(output(file).split("</head>")[0] + "</head><body></body></html>");
    const field = (attr, key) => {
      const nodes = doc.head.querySelectorAll(`meta[${attr}="${key}"]`);
      assert.equal(nodes.length, 1, file + " " + key);
      return nodes[0].content;
    };
    const og = (key) => field("property", "og:" + key);
    const twitter = (key) => field("name", "twitter:" + key);
    assert.equal(doc.querySelector('link[rel="canonical"]').href, url);
    assert.equal(og("url"), url);
    assert.equal(og("title"), doc.title);
    assert.equal(og("description"), field("name", "description"));
    assert.equal(og("type"), id === "article" ? "article" : "website");
    assert.equal(twitter("card"), "summary_large_image");
    for (const key of ["title", "description", "image", "image:alt"]) {
      assert.ok(og(key));
      assert.equal(twitter(key), og(key));
    }
    const path = "og/ridge/" + id + ".png";
    assert.equal(og("image"), home + path);
    assert.equal(og("image:type"), "image/png");
    const image = bytes("dist/" + path);
    assert.ok(image.equals(bytes("exports/" + path)));
    assert.equal(image.toString("hex", 0, 8), "89504e470d0a1a0a");
    assert.equal(image.readUInt32BE(16), 1200);
    assert.equal(image.readUInt32BE(20), 630);
    assert.equal(og("image:width"), "1200");
    assert.equal(og("image:height"), "630");
    doc.defaultView.close();
  }
});
