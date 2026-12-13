import { test } from "node:test";
import assert from "node:assert/strict";
import { esc, read, bytes, md, title, body, chapters, canonical, words, author } from "./story.mjs";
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
  const whole = readOutput("index.html");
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
  assert.ok(page.includes('<span class="keep-punctuation"><button data-actor="run">run marathons</button>,</span>'));
  assert.ok(page.includes('<span class="keep-punctuation">Co-leading</span>'));
  for (const html of [page, article, single]) {
    assert.ok(html.includes("scared me\u00a0—"));
    assert.doesNotMatch(html, /<code\b[^>]*>[^<]*<span class="keep-punctuation">/);
  }
});
