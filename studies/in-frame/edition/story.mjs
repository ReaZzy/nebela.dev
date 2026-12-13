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
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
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
export const summary =
  "Maksym was afraid to fix the tools that build and test software. He took a job doing just that. He learned to spot errors, tell people what went wrong, and fix the most important failures first. When he went back to building websites, he kept those habits.";
export const terms = [
  [
    "SDET",
    "Software development engineer in test. A developer who builds tools and writes code to check how software works.",
  ],
  ["Frontend", "The part of a website or app that people see and use."],
  ["SSH", "Secure Shell. A way to sign in to a remote computer and run commands."],
  ["IDE", "Integrated development environment. An app for writing, running and checking code."],
  ["CI", "Continuous integration. A system that builds and tests code when people make changes."],
  [
    "Pipeline",
    "A series of automated steps, such as building a website, testing it and sending it to a server.",
  ],
  ["Deploy", "Make a new version of an app or website available to use."],
  ["Node", "Node.js, a program that runs JavaScript outside the browser."],
  ["React", "A JavaScript library for building user interfaces."],
  [
    "E2E",
    "End to end. A test that follows a task from start to finish, like signing in and placing an order.",
  ],
  ["QA", "Quality assurance. The work of finding and preventing problems in a product."],
  ["CPU", "Central processing unit. The part of a computer that runs instructions."],
  ["UI", "User interface. The buttons, text and other parts of a product that people use."],
  ["ROI", "Return on investment. How much benefit you get for the time or money spent."],
  ["Flaky test", "A test that sometimes fails even though the code it checks has not changed."],
  ["CDP", "Chrome DevTools Protocol. A way for tools to control a browser."],
  [
    "DevOps",
    "Development and operations. The work of building, releasing and running software together.",
  ],
  ["JS", "JavaScript. A programming language used on the web."],
  ["Hook", "In React, a function that lets a component remember things or respond to changes."],
  [
    "DOM",
    "Document Object Model. A representation of a web page that a program can read and change.",
  ],
];
export const glossary =
  "<p>" +
  summary +
  "</p><dl>" +
  terms.map(([n, d]) => "<dt>" + esc(n) + "</dt><dd>" + esc(d) + "</dd>").join("") +
  "</dl>";
const source = paragraphs[0].slice(0, paragraphs[0].lastIndexOf("\n\n[X]("));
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
export const textBody = plain(raw.replace("@@chart@@", "")).replace(/ +([.,?!])/g, "$1");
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
  const out = raw
    .replace(/@@(pipeline|testing)@@/g, (_, id) => {
      if (format === "epub") return id + ".png";
      if (format === "rss") return pictures.find((p) => p.name === id).src;
      return uri("image/png", bytes("art/" + id + ".png"));
    })
    .replace("@@chart@@", format === "rss" ? "" : chart(format !== "html"));
  return out;
}
export const jsonld = {
  "@context": "https://schema.org",
  "@type": "BlogPosting",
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
export const rss =
  '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/"><channel><title>' +
  author +
  "</title><link>" +
  home +
  "</link><description>Writing by " +
  author +
  "</description><language>en</language><item><title>" +
  esc(title) +
  "</title><link>" +
  canonical +
  '</link><guid isPermaLink="true">' +
  canonical +
  "</guid><pubDate>Fri, 16 Jan 2026 00:00:00 GMT</pubDate><description>" +
  esc(desc) +
  "</description><content:encoded><![CDATA[" +
  body("rss") +
  "]]></content:encoded></item></channel></rss>\n";
export const fontCSS = read("style/layout.css")
  .split("@font-face")
  .slice(1, 4)
  .map((s) => "@font-face" + s)
  .join("")
  .replace(/\{\{(fonts\/.*?\.woff2)\}\}/g, (_, k) => uri("font/woff2", bytes(k)));
export const signature = read("art/marks/L1-field-notes.svg")
  .trim()
  .replace('role="img" aria-label="Maksym Nebela"', 'aria-hidden="true" focusable="false"');
export const walker = read("art/daypack.svg")
  .trim()
  .replace('role="img" aria-label="Maksym · Daypack"', 'aria-hidden="true" focusable="false"');
