import { test } from "node:test";
import assert from "node:assert/strict";
import {
  esc,
  read,
  bytes,
  md,
  title,
  body,
  chapters,
  canonical,
  words,
  author,
  desc,
} from "./story.mjs";
import { standaloneFiles } from "./view.mjs";

const readOutput = (name) => read("dist/" + name);
const book = bytes("dist/essay.epub");
const pdf = bytes("dist/essay.pdf");
const article = readOutput("article.html");
const single = readOutput("essay.html");
test("The article is present before scripts run and includes all section targets", () => {
  const ids = chapters.flatMap((entry) => [entry.id, ...entry.items.map((s) => s.id)]);
  for (const page of [single, article]) {
    assert.equal(page.match(/<article\b/g)?.length, 1);
    assert.equal(page.match(/<h1\b/g)?.length, 1);
    assert.ok(page.includes(body()));
    for (const id of ids) {
      assert.ok(page.includes('href="#' + id + '"'));
      assert.ok(page.includes('id="' + id + '"'));
    }
    assert.ok(!page.includes("Mark place"));
    assert.ok(!page.includes("← Writing"));
  }
});
test("The two standalone pages carry identical downloads", () => {
  const whole = readOutput("portable.html");
  for (const [k, target] of [
    ["pdf", pdf],
    ["epub", book],
  ]) {
    const url = standaloneFiles[k];
    assert.ok(single.includes('href="' + url + '"'));
    assert.ok(whole.includes('href="' + url + '"'));
    assert.ok(Buffer.from(url.slice(url.indexOf(",") + 1), "base64").equals(target));
  }
  assert.ok(pdf.subarray(0, 5).toString() === "%PDF-");
  assert.equal(book.subarray(30, 58).toString(), "mimetypeapplication/epub+zip");
});
test("N5 introduces the post with its description and keeps the full opening for the reader", () => {
  for (const file of ["index.html", "portable.html"]) {
    const page = readOutput(file);
    const cover = page.slice(page.indexOf('<main id="writing"'), page.indexOf("</main>"));
    assert.ok(cover.includes('class="n5-excerpt">' + esc(desc) + "</p>"));
    assert.doesNotMatch(cover, /Have you ever been afraid/);
    assert.match(page, /<article\b[^]*?Have you ever been afraid/);
    assert.equal(page.match(/class="n5-row"/g)?.length, 8);
  }
});
test("The regular homepage keeps gallery originals and downloads out of the initial HTML", () => {
  const page = readOutput("index.html");
  const initial = bytes("dist/index.html").length + bytes("dist/in-frame.js").length;
  assert.ok(initial < 610_000, "Combined HTML, styles, fonts and script: " + initial);
  assert.doesNotMatch(page, /data:(?:image\/(?:jpeg|webp)|application\/(?:pdf|epub\+zip));base64,/);
  for (const name of ["essay.pdf", "essay.epub", "maksym-nebela-cv.pdf"]) {
    assert.ok(page.includes('href="' + name + '"'), name);
    assert.ok(bytes("dist/" + name).length);
  }
  const previews = [...page.matchAll(/data-thumb="(photos\/gallery\/[^"]+)"/g)];
  assert.doesNotMatch(page, /src="photos\/gallery\//);
  const originals = [...page.matchAll(/data-full="(photos\/gallery\/[^"]+)"/g)];
  assert.ok(previews.length > 0);
  assert.equal(previews.length, originals.length);
  const ratios = (source) =>
    Array.from(source.matchAll(/data-ratio="([^"]+)"/g), (match) => Number(match[1]));
  const expected = ratios(page);
  assert.equal(expected.length, originals.length);
  assert.ok(expected.every((n) => Number.isFinite(n) && n > 0));
  assert.deepEqual(ratios(readOutput("portable.html")), expected);
  for (const [i, [, file]] of previews.entries()) {
    const src = originals[i][1];
    assert.equal(file, src.replace(".webp", "-thumb.webp"));
    assert.ok(bytes("dist/" + file).length < 14_000, file);
    assert.ok(bytes("dist/" + src).equals(bytes(src)), src);
  }
  const sources = [...page.matchAll(/data-(?:full|thumb|plate)="(photos\/(?!gallery\/)[^"]+)"/g)];
  assert.equal(sources.length, 8 * 3);
  for (const [, file] of sources) {
    const suffixes = file.includes(".")
      ? [""]
      : [".webp", ".png", ".js", "-small.webp", "-small.png", "-small.js"];
    for (const suffix of suffixes) assert.ok(bytes("dist/" + file + suffix).length, file + suffix);
  }
});
test("The plain sources match the article", () => {
  assert.equal(readOutput("article.md"), md);
  const meta = JSON.parse(readOutput("article.json"));
  assert.equal(meta.headline, title);
  assert.equal(meta.author.name, author);
  assert.equal(meta.url, canonical);
  assert.equal(meta.wordCount, words);
  assert.ok(meta.articleBody.startsWith("Have you ever been afraid"));
  assert.ok(meta.articleBody.endsWith("Thank you for reading!"));
  const feed = readOutput("feed.xml");
  assert.ok(feed.includes(body("rss")));
  assert.ok(!feed.includes("<script"));
  for (const name of ["article.md", "feed.xml", "article.json", "essay.epub", "essay.pdf"])
    assert.ok(article.includes('href="' + name + '"'));
});
test("Footnotes and navigation use native links without reader controls", () => {
  for (const page of [single, article, readOutput("index.html")]) {
    const start = page.indexOf('<div id="edition"');
    assert.ok(start >= 0);
    const reader = page.slice(start, page.indexOf("</article>", start));
    assert.ok(reader.includes("<summary>Chapters</summary>"));
    assert.ok(!/Reading guide|Copy link|Text settings|<dialog|signatureRow/.test(reader));
    const refs = [...reader.matchAll(/id="ref-(\d+)" href="#note-\1"/g)];
    assert.equal(refs.length, 1);
    assert.ok(reader.includes('SDET<sup><a id="ref-1"'));
    assert.ok(reader.includes(">Copy Markdown</button>"));
    assert.ok(reader.includes(esc(md)));
    assert.ok(!reader.includes('.md" download'));
    assert.ok(!reader.split("<article ")[1].includes("x.com/"));
    for (const [, id] of refs) {
      assert.ok(reader.includes(`id="note-${id}"`));
      assert.ok(reader.includes(`href="#ref-${id}"`));
    }
  }
});
test("The essay omits back links and keeps Copy Markdown last", () => {
  for (const page of [article, single, readOutput("index.html")]) {
    const reader = page.slice(page.indexOf('<div id="edition"'));
    assert.ok(!reader.includes("Back to all posts"));
    const actions = reader.match(/<div class="downloads"[^>]*>([\s\S]*?)<\/div>/)[1];
    assert.match(actions, /PDF<\/a>\s*<button[^>]*>Copy Markdown<\/button>/);
  }
});

test("Prose keeps punctuation attached without changing control names or code", () => {
  const page = readOutput("index.html");
  assert.ok(
    page.includes(
      '<span class="keep-punctuation"><button data-actor="run">run marathons</button>,</span>'
    )
  );
  assert.ok(page.includes('<span class="keep-punctuation">Co-leading</span>'));
  for (const html of [page, article, single]) {
    assert.ok(html.includes("scared me\u00a0—"));
    assert.doesNotMatch(html, /<code\b[^>]*>[^<]*<span class="keep-punctuation">/);
  }
});
