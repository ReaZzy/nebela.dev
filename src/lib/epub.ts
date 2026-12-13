import { readFile } from "node:fs/promises";
import { strToU8, zipSync, type Zippable } from "fflate";
import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { visit } from "unist-util-visit";
import { ME, absolute } from "@/constants/me";
import { inspectArtwork } from "./artwork";
import { renderPost } from "./article";
import type { BlogPost } from "@/utils/blog";

const xml = '<?xml version="1.0" encoding="utf-8"?>\n';
const escape = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const xhtml = (title: string, body: string) =>
  strToU8(`${xml}<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en">
<head><title>${escape(title)}</title><link href="book.css" rel="stylesheet" type="text/css"/></head>
<body>${body}</body></html>`);
const css = `body{margin:0 4%;font:1em/1.58 serif;text-align:left}
h1,h2,h3,h4{line-height:1.2;break-after:avoid;page-break-after:avoid}
h1{font-size:1.85em}h2{font-size:1.45em;margin-top:1.9em}h3{font-size:1.17em;margin-top:1.6em}
p{margin:0 0 1em}ol{padding-left:1.35em}li{margin-bottom:.55em}
figure,pre{break-inside:avoid;page-break-inside:avoid}
figure{margin:1.5em 0}img{display:block;width:100%;height:auto;margin:auto}
.sketch img{background:#161c19}.graph img{background:#fafaf4}
figcaption,header p,.footnotes{font-size:.92em}figcaption{margin-top:.7em}
pre{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;border:1px solid;padding:.66em;font-size:.88em}
sup{line-height:0}nav ol{list-style-type:none}`;

export async function makeEpub(post: BlogPost) {
  const { chapters, content } = await renderPost(post);
  const url = absolute(post.path);
  const root = fromHtml(content, { fragment: true });
  const images = new Map<string, string>();
  visit(root, "element", (el) => {
    const p = el.properties;
    if (el.tagName === "img") {
      const src = new URL(String(p.src));
      if (src.origin !== new URL(url).origin || !src.pathname.startsWith("/writing/"))
        throw new Error(`Missing local artwork: ${src}`);
      const name = src.pathname.slice("/writing/".length);
      images.set(name, src.pathname);
      p.src = name;
    }
    if (typeof p.href === "string" && p.href.startsWith(url + "#"))
      p.href = p.href.slice(url.length);
    if (p.role === "doc-noteref") p["epub:type"] = "noteref";
    if (el.tagName === "li" && String(p.id).startsWith("note-")) p["epub:type"] = "footnote";
  });
  const body = toHtml(root, { closeSelfClosing: true });
  const link = ({ id, text }: { id: string; text: string }) =>
    `<a href="article.xhtml#${escape(id)}">${escape(text)}</a>`;
  const toc = chapters
    .map(
      (chapter) =>
        `<li>${link(chapter)}${chapter.items.length ? "<ol>" + chapter.items.map((item) => "<li>" + link(item) + "</li>").join("") + "</ol>" : ""}</li>`
    )
    .join("");
  const files: Zippable = {
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(
      xml +
        '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
    ),
    "EPUB/book.css": strToU8(css),
    "EPUB/nav.xhtml": xhtml(
      "Contents",
      `<nav epub:type="toc" id="contents"><h1>Contents</h1><ol>${toc}</ol></nav>`
    ),
    "EPUB/article.xhtml": xhtml(
      post.title,
      `<main epub:type="bodymatter"><article id="opening"><header><h1>${escape(post.title)}</h1><p><time datetime="${post.published}">${post.dateLabel}</time> · ${post.minutes} min read</p></header>${body}</article></main>`
    ),
  };
  const manifest = await Promise.all(
    [...images].map(async ([name, path], index) => {
      const { type } = await inspectArtwork(path);
      files["EPUB/" + name] = await readFile("public" + path);
      return `<item id="image-${index}" href="${escape(name)}" media-type="${type}"/>`;
    })
  );
  files["EPUB/package.opf"] =
    strToU8(`${xml}<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="identifier" xml:lang="en">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="identifier">${url}</dc:identifier><dc:title>${escape(post.title)}</dc:title>
    <dc:language>en</dc:language><dc:creator>${escape(ME.name)}</dc:creator>
    <dc:date>${post.published}</dc:date><dc:description>${escape(post.description)}</dc:description>
    <meta property="dcterms:modified">${new Date().toISOString().slice(0, 19)}Z</meta>
    <meta property="schema:accessibilityFeature">tableOfContents</meta>
    <meta property="schema:accessibilityFeature">alternativeText</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="article" href="article.xhtml" media-type="application/xhtml+xml"/>
    <item id="style" href="book.css" media-type="text/css"/>
    ${manifest.join("\n    ")}
  </manifest>
  <spine><itemref idref="article"/></spine>
</package>`);
  return zipSync(files);
}
