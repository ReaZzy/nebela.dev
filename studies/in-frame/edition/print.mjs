import { chromium } from "playwright-core";
import { PDFDocument, PDFHexString, PDFName } from "pdf-lib";
import fs from "node:fs";
import { join } from "node:path";
import {
  author,
  body,
  bytes,
  canonical,
  desc,
  email,
  esc,
  uri,
  home,
  minutes,
  prettyDate,
  read,
  root,
  signature,
  title,
} from "./story.mjs";
// Print the same semantic article with its real fonts. The PDF has a text layer,
// a heading outline, link annotations, tagged figures and no site controls.
const fontCSS = [
  ["NText", "newsreader", 420, "100 449"],
  ["NText", "newsreader", 520, "450 900"],
  ["GSans", "geist", 500, "100 900"],
  ["GMono", "geist-mono", 400, "100 900"],
]
  .map(
    ([family, f, w, r]) =>
      "@font-face{font-family:" +
      family +
      ";font-weight:" +
      r +
      ";src:url(" +
      uri("font/ttf", bytes("fonts/print/" + f + "-" + w + ".ttf")) +
      ') format("truetype")}'
  )
  .join("");
const html =
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>' +
  esc(title) +
  " · " +
  author +
  '</title><meta name="author" content="' +
  author +
  '"><meta name="description" content="' +
  esc(desc) +
  '"><style>' +
  fontCSS +
  read("edition/print.css") +
  '</style></head><body><main><article><header><div><a href="' +
  home +
  '">' +
  author +
  '</a><time datetime="2026-01-16">' +
  prettyDate +
  " · " +
  minutes +
  ' min read</time></div><h1 aria-label="' +
  esc(title) +
  '">' +
  esc(title).replace(", then", ", <br>then") +
  "</h1></header>" +
  body("print") +
  "<footer>" +
  signature +
  '<span><a href="' +
  canonical +
  '">Original essay</a> · <a href="' +
  email +
  '">Email Maksym</a></span></footer></article></main></body></html>';
const browser = await chromium.launch({
  headless: true,
  chromiumSandbox: true,
  executablePath: process.env.CHROME_PATH || undefined,
});
try {
  const page = await browser.newPage({ offline: true });
  await page.emulateMedia({ media: "print" });
  await page.setContent(html, { waitUntil: "load" });
  // Chromium turns a CSS-filtered figure into untagged page artwork.
  // Apply its print ink before pagination so each original img keeps its alt.
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      [...document.images].map(async (img) => {
        await img.decode();
        const filter = getComputedStyle(img).getPropertyValue("--print-ink").trim();
        if (!filter) return;
        const paper = document.createElement("canvas");
        paper.width = img.naturalWidth;
        paper.height = img.naturalHeight;
        const ctx = paper.getContext("2d");
        ctx.filter = filter;
        ctx.drawImage(img, 0, 0);
        img.src = paper.toDataURL();
        await img.decode();
      })
    );
  });
  fs.mkdirSync(join(root, "exports"), { recursive: true });
  const data = await page.pdf({
    printBackground: true,
    preferCSSPageSize: true,
    outline: true,
    tagged: true,
  });
  const pdf = await PDFDocument.load(data, { updateMetadata: false });
  pdf.setTitle(title, { showInWindowTitleBar: true });
  pdf.setSubject(desc);
  pdf.setAuthor(author);
  pdf.setLanguage("en");
  const key = PDFName.of;
  // Use document order for keyboard traversal, retaining Chrome's structure tree.
  for (const sheet of pdf.getPages()) sheet.node.set(key("Tabs"), key("S"));
  // Chromium removes the space at a hard line break in a bookmark.
  const first = pdf.catalog.lookup(key("Outlines")).lookup(key("First"));
  first.set(key("Title"), PDFHexString.fromText(title));
  fs.writeFileSync(join(root, "exports/essay.pdf"), await pdf.save({ useObjectStreams: false }));
} finally {
  await browser.close();
}
