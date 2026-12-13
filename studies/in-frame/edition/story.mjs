import { keepPunctuation } from "./punctuation.mjs";
import { readFileSync as file } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { marked } from "marked";
export const root = dirname(dirname(fileURLToPath(import.meta.url)));
export const bytes = (name) => file(join(root, name));
export const read = (name) => bytes(name).toString("utf8");
export const uri = (type, data) =>
  "data:" + type + ";base64," + Buffer.from(data).toString("base64");
export const esc = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const plain = (s) =>
  s
    .replace(/<[^>]+>/g, " ")
    .replaceAll("&#39;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&")
    .replace(/\s+/g, " ")
    .trim();
export const md = read("article.md");
const [, titleLine, byline, link, ...paragraphs] = md.match(
  /^(#[^\n]+)\n\n([^\n]+)\n\n([^\n]+)\n\n([\s\S]+)$/
);
export const title = titleLine.slice(2);
export const author = byline.match(/\[([^\]]+)\]/)[1];
export const home = "https://nebela.dev/";
export const canonical = link.match(/\((.+)\)/)[1];
export const date = "2026-01-16",
  prettyDate = "16 Jan 2026",
  slug = "fe-sdet-fe-here-is-why";
export const desc = "The invisible work that made me a better frontend engineer.";
export const email = "mailto:maxim.nebela@gmail.com",
  social = "https://x.com/maksymnebela";
const noteText = "Software development engineer in test (SDET).";
function withFootnotes(html, format) {
  const epub = format === "epub";
  const ref = epub ? 'epub:type="noteref"' : 'role="doc-noteref"';
  const note = epub ? ' epub:type="footnote"' : "";
  const back = "Return to footnote 1 in the text";
  const returnLink =
    format === "html"
      ? `<a href="#ref-1" role="doc-backlink"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="M20 5v6a4 4 0 0 1-4 4H4m5 5-5-5 5-5"/></svg><span class="sr">${back}</span></a>`
      : `<a href="#ref-1" role="doc-backlink" aria-label="${back}">↩</a>`;
  const marker = `<sup><a id="ref-1" href="#note-1" ${ref} aria-label="Footnote 1">1</a></sup>`;
  if (!html.includes("SDET role")) throw Error("Missing SDET footnote reference");
  return (
    html.replace("SDET role", `SDET${marker} role`) +
    `<section class="footnotes" aria-labelledby="footnotes"><h2 id="footnotes">Footnotes</h2><ol><li id="note-1"${note}>${noteText} ${returnLink}</li></ol></section>`
  );
}
const source = paragraphs[0];
export const headings = [];
export const pictures = [];
const raw = marked
  .parse(source, { gfm: true, async: false })
  .trim()
  .replace(/<br>/g, "<br />")
  .replace(/<h([234])>(.*?)<\/h\1>/g, (_, n, label) => {
    const text = plain(label),
      id = text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "");
    headings.push({ depth: +n, id, text });
    return "<h" + n + ' id="' + id + '">' + label + "</h" + n + ">";
  })
  .replace(/<p><img src="([^"]*)" alt="([^"]*)"><\/p>/g, (_, src, alt) => {
    const [name, w, h] = src.includes("responsibility.")
      ? ["pipeline", 1413, 332]
      : ["testing", 844, 510];
    pictures.push({ name, src, alt, w, h });
    return (
      '<figure class="sketch ' +
      name +
      '"><img src="@@' +
      name +
      '@@" alt="' +
      alt +
      '" width="' +
      w +
      '" height="' +
      h +
      '" /></figure>'
    );
  })
  .replace(
    /<p><em>Completely made up and subjective chart\.<\/em> (.+?)<\/p>/,
    (_, meaning) =>
      '<figure class="graph">@@chart@@<figcaption><span>' +
      meaning +
      "</span> <em>Completely made up and subjective chart.</em></figcaption></figure>"
  )
  .replace(
    /(<h4 [^>]+>.+?<\/h4>\s*<pre>[\s\S]*?<\/pre>\s*<p>.*?<\/p>)/g,
    '<div class="example">$1</div>'
  )
  .replace("It was fear.", "It was <strong>fear</strong>.");
if (
  pictures.length !== 2 ||
  !raw.includes("@@chart@@") ||
  !raw.endsWith("reading!</p>") ||
  new Set(headings.map((h) => h.id)).size !== headings.length
)
  throw Error("Missing or ambiguous source blocks");
// Keep paragraph boundaries, picture descriptions and code in plain-text readers.
// Strip inline tags without inserting spaces into punctuation or identifiers.
export const textBody = raw
  .replace("@@chart@@", "")
  .replace(/<img [^>]*alt="([^"]*)"[^>]*>/g, "$1")
  .replace(/<li>/g, "• ")
  .replace(/<\/(p|h[234]|li|pre|figure)>/g, "\n")
  .replace(/<[^>]+>/g, "")
  .split("\n")
  .map(plain)
  .filter(Boolean)
  .join("\n\n");
export const words = textBody.split(/\s+/).length;
export const minutes = Math.ceil(words / 225);
export const chapters = [{ id: "opening", text: "Opening", depth: 2, items: [] }];
for (const h of headings) {
  if (h.depth === 2) chapters.push({ ...h, items: [] });
  if (h.depth === 3) chapters.at(-1).items.push(h);
}
export function chart(print = false) {
  const ink = print ? "#192823" : "currentColor",
    pine = print ? "#005932" : "var(--fir)";
  return (
    '<svg viewBox="0 0 510 244" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" stroke-linecap="round"><path d="M37 10V214H498" stroke="' +
    ink +
    '" stroke-width="1.5"/><path d="M37 106 C66 9 142 30 485 14" stroke="' +
    ink +
    '" stroke-width="3"/><path d="M37 212 C281 210 401 222 485 64" stroke="' +
    pine +
    '" stroke-dasharray="7 5" stroke-width="3"/><g fill="' +
    ink +
    '" font-family="sans-serif" font-size="18"><text x="146" y="52">Frontend</text><text x="372" y="141" fill="' +
    pine +
    '">SDET</text><text x="445" y="237">Effort</text><text transform="translate(21,179) rotate(-90)">Visibility of work</text></g></svg>'
  );
}
export function body(format = "html") {
  let content = withFootnotes(raw, format);
  if (format === "html") {
    content = keepPunctuation(content).replace(/<(h[234]|li) id="/g, '<$1 tabindex="-1" id="');
  } else if (format === "rss") {
    // Feed clients can combine multiple entries into one document.
    content = content.replaceAll('href="#', 'href="' + canonical + "#");
  }
  return content
    .replace(/@@(pipeline|testing)@@/g, (_, id) => {
      if (format === "epub") return id + ".png";
      if (format === "rss") return pictures.find((p) => p.name === id).src;
      return uri("image/png", bytes("art/" + id + ".png"));
    })
    .replace("@@chart@@", format === "rss" ? "" : chart(format !== "html"));
}
export const jsonld = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
  "@id": canonical,
  headline: title,
  description: desc,
  author: { "@type": "Person", name: author, url: home },
  datePublished: date,
  url: canonical,
  mainEntityOfPage: canonical,
  inLanguage: "en",
  wordCount: words,
  timeRequired: "PT" + minutes + "M",
  image: pictures.map((p) => p.src),
  articleSection: chapters.slice(1).map((ch) => ch.text),
};
const published = new Date(date + "T00:00:00Z");
const feedBody = body("rss");
export const jsonFeed = {
  version: "https://jsonfeed.org/version/1.1",
  title: "Writing by " + author,
  home_page_url: home,
  language: "en",
  authors: [{ name: author, url: home }],
  items: [
    {
      id: canonical,
      url: canonical,
      date_published: published.toISOString(),
      title,
      summary: desc,
      content_html: feedBody,
      content_text: textBody + "\n\nFootnotes\n\n1. " + noteText,
    },
  ],
};
export const rss = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${esc(jsonFeed.title)}</title>
    <link>${esc(home)}</link>
    <description>${esc(jsonFeed.title)}</description>
    <language>en</language>
    <item>
      <title>${esc(title)}</title>
      <link>${esc(canonical)}</link>
      <guid isPermaLink="true">${esc(canonical)}</guid>
      <dc:creator>${esc(author)}</dc:creator>
      <pubDate>${published.toUTCString()}</pubDate>
      <description>${esc(desc)}</description>
      <content:encoded><![CDATA[${feedBody.replaceAll("]]>", "]]]]><![CDATA[>")}]]></content:encoded>
    </item>
  </channel>
</rss>
`;
export const fontCSS = read("style/layout.css")
  .split("@font-face")
  .slice(1, 4)
  .map((s) => "@font-face" + s)
  .join("")
  .replace(/\{\{(fonts\/.*?\.woff2)\}\}/g, (_, k) => uri("font/woff2", bytes(k)));
// The N5 design uses Geist Sans and Mono for text. Newsreader is
// still available to the separate print build and the older comparisons.
export const screenFonts = fontCSS.slice(0, fontCSS.lastIndexOf("@font-face"));
export const signature = read("art/marks/L1-field-notes.svg")
  .trim()
  .replace('role="img" aria-label="Maksym Nebela"', 'aria-hidden="true" focusable="false"');
export const walker = read("art/daypack.svg")
  .trim()
  .replace('role="img" aria-label="Maksym · Daypack"', 'aria-hidden="true" focusable="false"');
