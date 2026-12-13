import { existsSync } from "node:fs";
import { author, esc, fontCSS, read } from "../edition/story.mjs";
import { themeHead } from "../edition/view.mjs";
import { latest, theme } from "./kit.mjs";

export async function writingPage(base) {
  // Use the site's archive when the edition includes one. Single-post
  // editions can still open the writing list from a local file.
  if (
    base.includes('id="all-writing"') &&
    existsSync(new URL("../edition/archive.mjs", import.meta.url))
  ) {
    const { archiveHTML } = await import("../edition/archive.mjs");
    // Reuse the portable build's original image and its matching cutout.
    const photo = base.match(/<img [^>]*id="pcottage"[^>]*src="([^"]+)"/)?.[1];
    const mask = base.match(/<img [^>]*id="cut-cottage"[^>]*src="([^"]+)"/)?.[1];
    if (photo && mask) return archiveHTML({ photo, mask });
  }
  return `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>All writing · ${esc(author)}</title>
${themeHead}
<style>
${fontCSS}
${read("edition/theme.css")}
html[data-theme=light] {color-scheme:light}
html[data-theme=dark] {color-scheme:dark}
body {margin:0 auto;width:var(--column);font:440 1rem/1.5 GSans,Arial,sans-serif;
  --fir:light-dark(#064e2b,#99e5ac);color:light-dark(#161d19,#f4f3eb);background:light-dark(#fbfaf4,#141717)}
.folio-mast,.formats {display:flex;align-items:center}
.folio-mast {justify-content:space-between;font:400 1.5rem/1 var(--pixels);letter-spacing:-.05em}
button {display:grid;place-items:center;cursor:pointer;border:none;background:none;color:inherit;width:44px;height:44px}
.entry {display:grid}
h2,p {margin:0}
a {text-decoration:none;color:inherit}
a:hover,a:focus-visible,.formats {color:var(--fir)}
.when {font:400 .9rem/1.4 GMono,monospace}
.formats a {padding-block:.75rem}
</style></head>
<body id="all-writing">
  <header class="folio-mast"><a href="n5.html">${esc(author)}</a>${theme}</header>
  <main>
    <h1>All writing</h1>
    <article class="entry">
      <div class="when"><time datetime="${latest.date}">${latest.prettyDate}</time><span>${latest.minutes} min read</span></div>
      <div class="summary">
        <h2><a href="${latest.href}">${latest.title}</a></h2>
        <p>${latest.description}</p>
      </div>
      <div class="formats"><a href="essay.epub" download>EPUB ↓</a><a href="essay.pdf" download>PDF ↓</a></div>
    </article>
  </main>
  <script>
    document.dispatchEvent(new Event("readermount"));
    window.addEventListener("keydown", event => {
      if (event.key === "Escape" && history.length > 1) {
        event.preventDefault();
        history.back();
      }
    });
  </script>
</body></html>`;
}
