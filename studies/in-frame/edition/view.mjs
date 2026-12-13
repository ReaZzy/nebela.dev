import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import {
  body,
  bytes,
  read,
  signature,
  walker,
  md,
  textBody,
  author,
  title,
  esc,
  date,
  prettyDate,
  minutes,
  chapters,
  canonical,
  home,
  email,
  social,
  desc,
  uri,
  jsonld,
  jsonFeed,
  rss,
  fontCSS,
  slug,
} from "./story.mjs";
import { epub } from "./epub.mjs";
const chapterLink = ({ id, text }) => `<a href="#${id}">${esc(text)}</a>`;
export const outline = chapters
  .map((chapter) => {
    const children = chapter.items.map((item) => `<li>${chapterLink(item)}</li>`).join("");
    return `<li>${chapterLink(chapter)}${children ? `<details><summary aria-label="Subsections of ${esc(chapter.text)}"></summary><ol>${children}</ol></details>` : ""}</li>`;
  })
  .join("");
export const track = `<div class="cut" hidden><img alt="" width="150" height="40" src="${JSON.parse(read("edition/trails.json"))[1].img}"><svg class="line" aria-hidden="true" focusable="false" preserveAspectRatio="none"><path fill="none" stroke="currentColor" stroke-width="1.25"/></svg>${walker}</div>`;
const stamp = (href, c) =>
  '<a class="by ' +
  c +
  '" rel="author" href="' +
  href +
  '" aria-label="Maksym Nebela, home">' +
  signature +
  '<span class="sr">Maksym Nebela</span></a>';
export const pdfBlob = bytes("exports/essay.pdf");
export const bookBlob = await epub();
export const standaloneFiles = {
  epub: uri("application/epub+zip", bookBlob),
  pdf: uri("application/pdf", pdfBlob),
};
export const staticFiles = { epub: "essay.epub", pdf: "essay.pdf" };
export const themeHead =
  '<meta name="color-scheme" content="light dark"><script>' +
  read("edition/theme.js") +
  "</script>";
export const themeButton = `<button type="button" class="theme-toggle" aria-label="Switch theme" hidden>
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
       stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <g class="sun"><circle cx="12" cy="12" r="4.3"/>
      <path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/>
    </g>
    <path class="moon" d="M20.9 14.1A9.2 9.2 0 0 1 9.9 3.1a9.1 9.1 0 1 0 11 11Z"/>
  </svg>
</button>`;
export const alternates = `<link rel="alternate" type="application/rss+xml" title="Writing by ${esc(author)}" href="feed.xml">
    <link rel="alternate" type="application/feed+json" title="Writing by ${esc(author)}" href="feed.json">
    <link rel="alternate" type="text/markdown" href="article.md">
    <link rel="alternate" type="application/epub+zip" href="essay.epub">
    <link rel="alternate" type="application/pdf" href="essay.pdf">
    <link rel="alternate" type="application/ld+json" href="article.json">
    <script type="application/ld+json">${JSON.stringify(jsonld).replaceAll("<", "\\u003c")}</script>`;
export const head = `${themeHead}
    <meta name="author" content="${esc(author)}">
    <meta name="description" content="${esc(desc)}">
    <link rel="canonical" href="${esc(canonical)}">
    ${alternates}`;
export const css =
  read("edition/reader.css") +
  read("edition/trail.css") +
  read("edition/motion.css") +
  read("edition/theme.css");
export function markup({ files = standaloneFiles } = {}) {
  return `<div id="edition" lang="en">
    <nav aria-label="Skip links"><a class="skip-read" href="#opening">Skip to essay</a></nav>
    <button class="mobile-trail" data-trail="open" data-minutes="${minutes}" type="button" hidden aria-label="Open chapters" aria-haspopup="dialog" aria-controls="chapter-dialog" aria-expanded="false">
      <span class="trail-label" aria-hidden="true"></span>
    </button>
    <div class="spread">
      <aside class="left" aria-label="Essay navigation">
        ${stamp(home, "large")}
        ${themeButton}
        <details class="outline">
          <summary>Chapters</summary>
          <nav aria-label="Chapters"><ol>${outline}<li><a href="#footnotes">Footnotes</a></li></ol></nav>
        </details>
        ${track}
        <div class="readout"><span>${minutes} min read</span><span class="position"></span></div>
        <div class="downloads" role="navigation" aria-label="Contact and article formats">
          <a href="${social}">X<span class="sr"> profile of Maksym Nebela</span></a>
          <a href="${email}">Email</a>
          <a href="${files.epub}" download="${slug}.epub">EPUB</a>
          <a href="${files.pdf}" download="${slug}.pdf">PDF</a>
          <button type="button" class="copy-md" aria-live="polite" aria-atomic="true" hidden>Copy Markdown</button>
          <details class="manual"><summary>Markdown</summary>
            <textarea readonly aria-label="Select and copy Markdown">${esc(md)}</textarea>
          </details>
        </div>
      </aside>
      <main class="column" id="essay-main">
        <article aria-labelledby="essay-heading" itemscope itemtype="https://schema.org/BlogPosting" itemid="${canonical}">
          <header class="front" id="opening" tabindex="-1">
            <div class="meta"><time itemprop="datePublished" datetime="${date}">${prettyDate}</time><span> · ${minutes} min read</span></div>
            <h1 itemprop="headline" id="essay-heading" tabindex="-1">${esc(title).replace(", then came back", ", <span>then came back</span>")}</h1>
            <span class="sr byline">By <span itemprop="author">${author}</span></span>
          </header>
          <div class="prose" itemprop="articleBody">${body()}</div>
        </article>
      </main>
    </div>
    <dialog class="chapter-sheet" aria-labelledby="chapter-title" id="chapter-dialog">
      <button type="button" class="dismiss">Close</button>
      <h2 id="chapter-title">Chapters</h2>
      <div class="outline"></div>
    </dialog>
  </div>`;
}
export function client({ combined = false, inline = false, images } = {}) {
  const hills = images || JSON.parse(read("edition/trails.json"));
  return (
    ";(()=>{const embedded=" +
    combined +
    ",demo=" +
    inline +
    ",routes=" +
    JSON.stringify(combined ? hills : [hills[1]]) +
    ";\n" +
    read("edition/walker.js") +
    read("edition/reader.js") +
    "\n})();"
  );
}
export function documentHTML({
  files = standaloneFiles,
  inline = false,
  styles = fontCSS,
  extra = "",
  images,
  script = "",
} = {}) {
  return (
    '<!DOCTYPE html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>' +
    esc(title) +
    " · " +
    author +
    "</title>" +
    head +
    "<style>" +
    styles +
    css +
    read("edition/window.css") +
    extra +
    "</style></head><body>" +
    markup({ files }) +
    "<script>" +
    client({ inline, images }) +
    script +
    "</script></body></html>"
  );
}
export function emit(dir) {
  mkdirSync(dir, { recursive: true });
  for (const [name, data] of Object.entries({
    "essay.html": documentHTML(),
    "essay.epub": bookBlob,
    "essay.pdf": pdfBlob,
    "article.md": md,
    "article.json": JSON.stringify({ ...jsonld, articleBody: textBody }, null, 2) + "\n",
    "feed.xml": rss,
    "feed.json": JSON.stringify(jsonFeed, null, 2) + "\n",
    "article.html": documentHTML({ files: staticFiles }),
  }))
    writeFileSync(join(dir, name), data);
}
