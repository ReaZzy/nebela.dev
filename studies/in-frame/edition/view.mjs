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
  pictures,
  glossary,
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
const drawings = {
  list: "M8 5h13M8 12h13M8 19h13M3 5h.3M3 12h.3M3 19h.3",
  copy: "M9 8h11v13H9zM15 5V3H4v13h2",
  link: "M8.8 15.2l6.4-6.4M10 6l1.8-1.8a5.6 5.6 0 0 1 8 8L18 14m-4 4-1.8 1.8a5.6 5.6 0 0 1-8-8L6 10",
  book: "M12 6c-2.8-2-6.4-2.3-10-1v14c3.5-1.4 7.2-1 10 1 2.8-2 6.4-2.4 10-1V5c-3.6-1.3-7.2-1-10 1zm0 0v14",
  paper: "M6 3h8l5 5v13H5V3zM14 3v6h5M9 13h6m-6 4h4",
  down: "M12 3v12m-5-5 5 5 5-5m-16 7v3h22v-3",
  mail: "M3 5h18v14H3zM3 6l9 7 9-7",
  external: "M6 18 18 6M7 6h11v11",
  close: "M5 5l14 14m0-14L5 19",
  check: "M3 12l6 6L21 5",
  arrow: "M2 12Q8 10.8 22 12M14 6Q18 10 22 12Q18 13 14 18",
  fold: "M6 9l6 6 6-6",
  more: "M4 12h.5m7.2 0h.6m7.2 0h.5",
  type: "M1 18 7 5l6 13M4 13h6m6-3q6-2 6 3v5m0-5q-7-.4-7 3 0 4 7 1",
};
const icon = (n) =>
  '<svg aria-hidden="true" focusable="false" class="i i-' +
  n +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
  (n === "more" ? 3.2 : n === "arrow" ? 2.15 : 1.75) +
  '" stroke-linecap="round" stroke-linejoin="round"><path d="' +
  drawings[n] +
  '"/></svg>';
const outline = chapters
  .map(
    (h) =>
      '<li class="chapter"><div><a href="#' +
      h.id +
      '" data-id="' +
      h.id +
      '">' +
      icon("arrow") +
      esc(h.text) +
      "</a>" +
      (h.items.length
        ? '<button class="fold js" type="button" aria-controls="children-' +
          h.id +
          '" aria-expanded="false" aria-label="Subsections of ' +
          esc(h.text) +
          '">' +
          icon("fold") +
          "</button>"
        : "") +
      "</div>" +
      (h.items.length
        ? '<ol id="children-' +
          h.id +
          '" class="nested">' +
          h.items
            .map(
              (s) =>
                '<li><a href="#' + s.id + '" data-id="' + s.id + '">' + esc(s.text) + "</a></li>"
            )
            .join("") +
          "</ol>"
        : "") +
      "</li>"
  )
  .join("");
const support =
  '<section id="contents-pane" aria-labelledby="contents-name"><h2 class="eyebrow" id="contents-name">Chapters</h2><nav aria-label="Chapters"><ol class="chapters">' +
  outline +
  "</ol></nav></section>";
function download(id, href, name, label, ic) {
  return (
    '<a data-format="' +
    id +
    '" class="act" href="' +
    href +
    '" download="' +
    name +
    '">' +
    icon(ic) +
    "<span>" +
    label +
    "</span>" +
    icon("down") +
    "</a>"
  );
}
const launch = (type, label, ic, txt = "") =>
  '<button type="button" class="js launch ' +
  (txt ? "act" : "") +
  '" data-panel="' +
  type +
  '" aria-label="' +
  label +
  '" aria-haspopup="dialog">' +
  icon(ic) +
  (txt ? "<span>" + txt + "</span>" : "") +
  "</button>";
const copy = (id, label, ic) =>
  '<button type="button" class="act copy js" data-copy="' +
  id +
  '">' +
  icon(ic) +
  icon("check") +
  "<span>" +
  label +
  "</span></button>";
function commands(files) {
  return (
    '<section id="actions-pane" aria-label="Article actions"><div class="paperTools">' +
    copy("md", "Copy Markdown", "copy") +
    download("epub", files.epub, slug + ".epub", "EPUB", "book") +
    download("pdf", files.pdf, slug + ".pdf", "PDF", "paper") +
    '<a class="nojs" href="' +
    files.md +
    '" data-source download="' +
    slug +
    '.md">Markdown</a>' +
    copy("link", "Copy link", "link") +
    '</div><div class="displayTools">' +
    launch("display", "Text settings", "type", "Text settings") +
    launch("notes", "Reading guide", "book", "Reading guide") +
    '</div><div class="contacts"><a href="' +
    social +
    '" aria-label="X profile of Maksym Nebela">X ' +
    icon("external") +
    '</a><a href="' +
    email +
    '">Email ' +
    icon("external") +
    "</a></div></section>"
  );
}
const track =
  '<div class="route js"><button class="mini" type="button" aria-label="Chapters and reading position" aria-haspopup="dialog" aria-describedby="hint-trail"><span class="cut" aria-hidden="true"><img alt="" width="150" height="40"><svg class="line" preserveAspectRatio="none" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
  walker +
  '</span></button><span class="readout"><span>' +
  minutes +
  ' min read</span><span class="position"></span></span><span class="tip" aria-hidden="true"></span></div>';
const settings =
  '<section id="display-pane" aria-label="Text settings" hidden>' +
  '<fieldset><legend>Paper</legend><div class="modes">' +
  [
    ["ink", "Dark"],
    ["paper", "Light"],
    ["sepia", "Warm"],
    ["contrast", "Black"],
  ]
    .map(
      ([key, label]) =>
        '<button class="tone" data-tone="' +
        key +
        '" type="button" aria-pressed="false"><span aria-hidden="true">Aa</span>' +
        label +
        "</button>"
    )
    .join("") +
  "</div></fieldset>" +
  '<fieldset><legend>Typeface</legend><div class="duo"><button data-face="serif" type="button" aria-pressed="true">Serif</button><button type="button" data-face="sans" aria-pressed="false">Sans serif</button></div></fieldset>' +
  '<div class="resize"><span>Text size</span><button aria-label="Decrease text size" type="button" data-step="-1">−</button><output aria-label="Text size">100%</output><button aria-label="Increase text size" type="button" data-step="1">+</button></div>' +
  '<label class="tick"><input type="checkbox" name="room">More space between lines and paragraphs</label><label class="tick"><input type="checkbox" name="short">Shorter lines</label><label class="tick"><input type="checkbox" name="motion">Reduce motion</label>' +
  '<button type="button" class="reset">Reset to defaults</button></section>';
const transcripts =
  '<div class="notes-drawings"><h2>In the drawings</h2>' +
  pictures.map((p) => "<p>" + p.alt + "</p>").join("") +
  "</div>";
const panels =
  '<dialog id="reader-dialog" aria-label="Reader tools"><div class="menuHead"><div class="tabset" role="group" aria-label="Reader tools"><button type="button" data-tab="contents">Chapters</button><button type="button" data-tab="actions">Actions</button><button type="button" data-tab="display">Text</button><button type="button" data-tab="notes">Guide</button></div><button type="button" class="close" aria-label="Close reader tools">' +
  icon("close") +
  '</button></div><div class="tray">' +
  '<div class="jump"><label for="jump-range">Reading position</label><output class="position" for="jump-range"></output><input type="range" min="0" max="1000" value="0" step="1" id="jump-range"></div>' +
  settings +
  '<section id="notes-pane" aria-label="Reading guide" hidden><h2>In brief</h2>' +
  glossary.replace("<dl>", "<h2>Terms and abbreviations</h2><dl>") +
  transcripts +
  "</section>" +
  '<section id="manual-pane" hidden><label for="raw">Select and copy</label><textarea autocapitalize="off" readonly id="raw" spellcheck="false"></textarea></section></div></dialog>';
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
  md: uri("text/markdown;charset=utf-8", md),
};
export const staticFiles = { epub: "essay.epub", pdf: "essay.pdf", md: "article.md" };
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
export const css = read("edition/reader.css");
export function markup({ files = standaloneFiles, combined = false, inline = false } = {}) {
  const here = combined ? "#writing" : home;
  return (
    '<div id="edition" lang="en" data-tone="ink" data-face="serif"' +
    (combined ? " hidden" : "") +
    ">" +
    '<a class="skip-read" href="#opening">Skip to essay</a><a class="skip-tools" href="#contents-pane">Skip to chapters and actions</a>' +
    '<div class="spread">' +
    '<main class="column" id="essay-main"><article aria-labelledby="essay-heading">' +
    '<header class="front" id="opening" tabindex="-1">' +
    '<div class="meta">' +
    stamp(here, "small") +
    '<div class="dateline"><time datetime="' +
    date +
    '">' +
    prettyDate +
    '</time><span class="compact">' +
    minutes +
    " min read</span></div>" +
    '<div class="compact shortcuts">' +
    launch("contents", "Chapters", "list") +
    launch("actions", "Reader actions and downloads", "more") +
    "</div>" +
    '<a class="compact nojs" href="#contents-pane">Contents</a></div>' +
    '<h1 id="essay-heading" tabindex="-1">' +
    esc(title).replace(", then", ", <span>then") +
    "</span></h1>" +
    '<span class="sr">By ' +
    author +
    "</span></header>" +
    '<div class="prose">' +
    body() +
    "</div>" +
    '<footer class="signatureRow">' +
    stamp(here, "finish") +
    '<div class="tail"></div><div class="compact">' +
    launch("actions", "Reader actions and downloads", "more") +
    "</div></footer>" +
    "</article></main>" +
    '<aside class="left" aria-label="Essay navigation">' +
    stamp(here, "large") +
    '<div class="trackLeft"></div><div class="outline">' +
    support +
    "</div></aside>" +
    '<aside class="right" aria-label="Reading and sharing"><div class="trackRight">' +
    track +
    '</div><div class="commands">' +
    commands(files) +
    "</div></aside>" +
    "</div>" +
    '<button type="button" class="edge js" aria-label="Open chapters and reading position" aria-haspopup="dialog" tabindex="-1"><span class="thread" aria-hidden="true"><b></b></span></button>' +
    '<div id="notice" role="status" aria-atomic="true"></div>' +
    '<p class="sr" id="hint-trail">Activate for chapters. Drag horizontally to preview a section. Release to go there or move off the trail to cancel. The arrow keys change chapters.</p>' +
    panels +
    "<noscript><details><summary>Reading guide</summary>" +
    glossary +
    transcripts +
    "</details></noscript></div>"
  );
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
    ",source=" +
    JSON.stringify(md).replaceAll("<", "\\u003c") +
    ";\n" +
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
