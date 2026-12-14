// Republish the accessible PDF from the same built article. Keep Chromium out of
// the deployment build so a static host only has to copy the checked-in edition.
import { readFile, mkdir, writeFile, readdir } from "node:fs/promises";
import sharp from "sharp";
import { JSDOM, VirtualConsole } from "jsdom";
import { chromium } from "playwright-core";
import { PDFDocument, PDFDict, PDFHexString, PDFName } from "pdf-lib";

const dataUrl = async (type: string, path: string) =>
  `data:${type};base64,${(await readFile(path)).toString("base64")}`;
const faces = [
  ["NText", "scripts/print/newsreader-420.ttf", "100 449"],
  ["NText", "scripts/print/newsreader-520.ttf", "450 900"],
  ["GSans", "src/assets/geist-500.ttf", "100 900"],
  ["GMono", "public/fonts/geist-mono.woff2", "100 900"],
];
const fonts = await Promise.all(
  faces.map(async ([name, path, weight]) => {
    const url = await dataUrl(path.endsWith(".woff2") ? "font/woff2" : "font/ttf", path);
    return `@font-face{font-family:${name};font-weight:${weight};src:url(${url})}`;
  })
);
const style = fonts.join("\n") + (await readFile("scripts/print/article.css", "utf8"));
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

async function print(slug: string) {
  const source = await readFile(`dist/blog/${slug}/index.html`, "utf8");
  const dom = new JSDOM(source, { virtualConsole: new VirtualConsole() });
  const doc = dom.window.document;
  if (!doc.querySelector<HTMLLinkElement>('link[rel="alternate"][type="application/pdf"]')) {
    dom.window.close();
    return;
  }
  const { author, headline, description } = JSON.parse(
    doc.querySelector<HTMLElement>('script[type="application/ld+json"]')!.textContent
  );
  const article = doc.querySelector("article")!;
  const header = article.querySelector("header")!;
  header.prepend(header.querySelector<HTMLElement>(".stamp")!);
  article.querySelectorAll<HTMLAnchorElement>(".permalink").forEach((link) => link.remove());
  article
    .querySelectorAll<HTMLAnchorElement>("a.enlarge")
    .forEach((link) => link.replaceWith(...link.childNodes));
  article.querySelectorAll<HTMLElement>('[role="doc-backlink"]').forEach((link) => {
    link.textContent = "↩";
  });
  article
    .querySelectorAll<HTMLElement>("[tabindex]")
    .forEach((el) => el.removeAttribute("tabindex"));
  await Promise.all(
    [...article.querySelectorAll<HTMLImageElement>("figure img")].map(async (img) => {
      img.removeAttribute("loading");
      const src = img.getAttribute("src")!;
      img.closest("figure")!.classList.add(src.split("/").pop()!.split(".")[0]);
      const { format } = await sharp("dist" + src).metadata();
      img.src = await dataUrl(format === "svg" ? "image/svg+xml" : "image/" + format, "dist" + src);
    })
  );
  for (const heading of article.querySelectorAll("h4")) {
    const pre = heading.nextElementSibling;
    if (pre?.tagName !== "PRE") continue;
    const caption = pre.nextElementSibling;
    const group = doc.createElement("div");
    group.className = "example";
    heading.before(group);
    group.append(heading, pre);
    if (caption?.tagName === "P") group.append(caption);
  }
  const page = await browser.newPage({ offline: true });
  await page.emulateMedia({ media: "print" });
  await page.setContent(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>${style}</style></head><body><main>${article.outerHTML}</main></body></html>`
  );
  await page.evaluate(async (title) => {
    document.title = title;
    await document.fonts.ready;
    // Keep the drawings as tagged images. A live print filter would flatten the alt text.
    await Promise.all(
      [...document.images].map(async (img) => {
        await img.decode();
        const ink = getComputedStyle(img).getPropertyValue("--print-ink").trim();
        if (!ink) return;
        const canvas = document.createElement("canvas");
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext("2d")!;
        ctx.filter = ink;
        ctx.drawImage(img, 0, 0);
        img.src = canvas.toDataURL();
        await img.decode();
      })
    );
  }, headline);
  const bytes = await page.pdf({
    printBackground: true,
    preferCSSPageSize: true,
    outline: true,
    tagged: true,
  });
  await page.close();
  dom.window.close();
  const pdf = await PDFDocument.load(bytes, { updateMetadata: false });
  pdf.setTitle(headline, { showInWindowTitleBar: true });
  pdf.setSubject(description);
  pdf.setAuthor(author.name);
  pdf.setLanguage("en");
  const key = PDFName.of;
  for (const sheet of pdf.getPages()) sheet.node.set(key("Tabs"), key("S"));
  const first = pdf.catalog.lookup(key("Outlines"), PDFDict).lookup(key("First"), PDFDict);
  first.set(key("Title"), PDFHexString.fromText(headline));
  const file = await pdf.save({ useObjectStreams: false });
  const output = `blog/${slug}`;
  await mkdir("public/" + output, { recursive: true });
  await Promise.all(
    ["public", "dist"].map((folder) => writeFile(`${folder}/${output}/article.pdf`, file))
  );
  console.log(`Wrote ${output}/article.pdf (${pdf.getPageCount()} pages)`);
}
try {
  for (const entry of await readdir("dist/blog", { withFileTypes: true })) {
    // Print one at a time to keep the browser's image and font memory bounded.
    // oxlint-disable-next-line no-await-in-loop
    if (entry.isDirectory()) await print(entry.name);
  }
} finally {
  await browser.close();
}
