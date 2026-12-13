import { buildSync } from "esbuild";
import { join } from "node:path";
import { mkdirSync, writeFileSync } from "node:fs";
import {
  body,
  root,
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
  rss,
  fontCSS,
  slug,
} from "./story.mjs";
import { epub } from "./epub.mjs";
const typography = buildSync({
  entryPoints: [join(root, "edition/justify.js")],
  bundle: true,
  write: false,
  minify: true,
  globalName: "typography",
  banner: { js: "/*" + read("node_modules/fast-justify/LICENSE") + "*/" },
}).outputFiles[0].text;
const chapterLink = ({ id, text }) => `<a href="#${id}">${esc(text)}</a>`;
export const outline = chapters
  .map((chapter) => {
    const children = chapter.items.map((item) => `<li>${chapterLink(item)}</li>`).join("");
    return `<li>${chapterLink(chapter)}${children ? `<details><summary aria-label="Subsections of ${esc(chapter.text)}"></summary><ol>${children}</ol></details>` : ""}</li>`;
  })
  .join("");
export const track = `<div class="cut" hidden aria-hidden="true"><img alt="" width="150" height="40"><svg class="line" preserveAspectRatio="none"><path fill="none" stroke="currentColor" stroke-width="1.25"/></svg>${walker}</div>`;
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
export const head =
  '<meta name="author" content="' +
  author +
  '"><meta name="description" content="' +
  esc(desc) +
  '"><link rel="canonical" href="' +
  canonical +
  '"><link rel="alternate" type="text/markdown" href="article.md"><link rel="alternate" type="application/rss+xml" title="Maksym Nebela" href="feed.xml"><link rel="alternate" type="application/epub+zip" href="essay.epub"><link rel="alternate" type="application/pdf" href="essay.pdf"><link rel="alternate" type="application/ld+json" href="article.json"><script type="application/ld+json">' +
  JSON.stringify(jsonld) +
  "</script>";
export const css =
  read("edition/reader.css") + read("edition/trail.css") + read("edition/motion.css");
export function markup({ files = standaloneFiles, combined = false } = {}) {
  const here = combined ? "#writing" : home;
  const back = `<a class="back-posts" href="${combined ? here : home + "blog"}">← Back to all posts</a>`;
  return `<div id="edition" lang="en"${combined ? " hidden" : ""}>
    <a class="skip-read" href="#opening">Skip to essay</a>
    <div class="spread">
      <aside class="left" aria-label="Essay navigation">
        ${stamp(here, "large")}
        <details class="outline" open>
          <summary>Chapters</summary>
          <nav aria-label="Chapters"><ol>${outline}<li><a href="#footnotes">Footnotes</a></li></ol></nav>
        </details>
        ${track}
        <div class="readout"><span>${minutes} min read</span><span class="position"></span></div>
        <div class="downloads">
          <a href="${social}" aria-label="X profile of Maksym Nebela">X</a>
          <a href="${email}">Email</a>
          <a href="${files.epub}" download="${slug}.epub">EPUB</a>
          <a href="${files.pdf}" download="${slug}.pdf">PDF</a>
          <button type="button" class="copy-md" aria-live="polite" hidden>Copy Markdown</button>
          <details class="manual"><summary>Markdown</summary>
            <textarea readonly aria-label="Select and copy Markdown">${esc(md)}</textarea>
          </details>
        </div>
      </aside>
      <main class="column" id="essay-main">
        ${back}
        <article aria-labelledby="essay-heading">
          <header class="front" id="opening" tabindex="-1">
            <div class="meta"><time datetime="${date}">${prettyDate}</time><span> · ${minutes} min read</span></div>
            <h1 id="essay-heading" tabindex="-1">${esc(title).replace(", then came back", ", <span>then came back</span>")}</h1>
            <span class="sr">By ${author}</span>
          </header>
          <div class="prose">${body()}</div>
        </article>
        ${back}
      </main>
    </div>
    <button class="mobile-trail" data-trail="open" data-minutes="${minutes}" type="button" hidden aria-label="Open chapters" aria-haspopup="dialog">
      <span class="trail-label" aria-hidden="true"></span>
    </button>
    <dialog class="chapter-sheet" aria-label="Chapters">
      <button type="button" class="dismiss">Close</button>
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
    typography +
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
    markup({ files, inline }) +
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
    "article.html": documentHTML({ files: staticFiles }),
  }))
    writeFileSync(join(dir, name), data);
}
