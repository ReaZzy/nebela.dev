import {
  author,
  canonical,
  date,
  desc,
  esc,
  screenFonts,
  home,
  minutes,
  prettyDate,
  read,
  signature,
  textBody,
  title,
  slug,
} from "./story.mjs";
import { copyControls, themeButton, themeHead } from "./view.mjs";
import { shareHead } from "./ridgeline.mjs";
import { sections } from "./branding.mjs";
import { places } from "../places.mjs";

const arrow = `<svg class="pen" viewBox="0 0 48 28" fill="none" stroke="currentColor"
  stroke-width="3.15" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  <path d="M3 16C13 13 32 13 43 14"/><path d="M32 4Q38 11 44 14Q37 17 31 24"/>
</svg>`;

const writer = read("art/code.svg").replace(
  /role="img" aria-label="[^"]+"/,
  'aria-hidden="true" focusable="false"'
);
const download = (label, file, extension) => `<a href="${file}" download="${slug}.${extension}">
  ${label}<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor"
    stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M10 2v11m-4-4 4 4 4-4"/><path d="M4 17h12"/>
  </svg></a>`;

export function archive(embedded = false) {
  const hidden = embedded ? " hidden" : "";
  return `<div id="all-writing" class="folio"${hidden}>
  <header class="folio-mast">
    <a class="skip-read" href="#archive-title">Skip to writing</a>
    <a class="by" href="index.html" data-route="writing" rel="author" aria-label="Maksym Nebela, home">${signature}</a>
    <nav aria-label="Main">
      <a href="photos/index.html" data-route="photos">photos</a>
      <a href="about/index.html" data-route="about">about</a>
      ${themeButton}
    </nav>
  </header>
  <main aria-labelledby="archive-title"${hidden}>
    <h1 id="archive-title" tabindex="-1">All writing</h1>
    <ol class="entries" aria-label="Essays" role="list">
      <li class="entry">
        <div class="when"><time datetime="${date}">${prettyDate}</time><span>${minutes} min read</span></div>
        <div class="summary">
          <h2><a href="article.html" data-route="essay">${esc(title)}&nbsp;${arrow}</a></h2>
          <p>${esc(desc)}</p>
          <div class="formats" role="group" aria-label="Essay formats">
            ${download("EPUB", "essay.epub", "epub")}
            ${download("PDF", "essay.pdf", "pdf")}
            ${copyControls}
          </div>
        </div>
      </li>
    </ol>
  </main>
  <footer class="desk" hidden>
    <div class="impression" aria-hidden="true"></div>
    <div class="typist" aria-hidden="true">
      ${writer}
    </div>
    <canvas class="chimney" aria-hidden="true"></canvas>
    <canvas class="weather" aria-hidden="true"></canvas>
    <button class="stop-typing" type="button" aria-label="Pause motion">
      <svg viewBox="0 0 20 20" width="17" height="17" fill="currentColor" aria-hidden="true"><path d="M5 4h3.5v12H5zM11.5 4H15v12h-3.5Z"/></svg>
    </button>
  </footer>
</div>`;
}

export function archiveHTML(plate) {
  const url = home + "blog/";
  const listing = {
    "@context": "https://schema.org",
    "@type": "Blog",
    name: "All writing · " + author,
    url,
    author: { "@type": "Person", name: author, url: home },
    blogPost: [{ "@type": "BlogPosting", headline: title, datePublished: date, url: canonical }],
  };
  const cottage = places[0];
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
${shareHead("blog")}
<link rel="alternate" type="application/rss+xml" href="feed.xml" title="Writing by ${esc(author)}">
<link rel="alternate" type="application/feed+json" href="feed.json" title="Writing by ${esc(author)}">
<script type="application/ld+json">${JSON.stringify(listing).replaceAll("<", "\\u003c")}</script>
${themeHead}
<style>${screenFonts}${read("edition/paper.css")}${read("edition/figure.css")}${read("edition/theme.css")}${read("edition/archive.css")}${sections}</style>
</head><body>
${archive()}
<div hidden>
  <img alt="" id="pcottage" src="${plate.photo}">
  <img alt="" id="cut-cottage" src="${plate.mask}">
</div>
<script>(() => {
  document.dispatchEvent(new Event("readermount"));
  ${read("edition/copy.js")}
  ${read("edition/offline.js")}
  const nightInk = () => document.documentElement.dataset.theme === "dark";
  ${read("script/press.js")}
  ${read("script/print.js")}
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let still = reduced.matches;
  reduced.addEventListener("change", e=>{still=e.matches});
  (${read("edition/archive.js")})({
    place: () => (${JSON.stringify(cottage)}),
    text: ${JSON.stringify(textBody).replaceAll("<", "\\u003c")},
    paused: () => still,
    pause: value => {still=value}
  });
})();</script>
</body></html>\n`;
}
