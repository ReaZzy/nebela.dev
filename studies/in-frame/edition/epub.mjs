import yazl from "yazl";
import {
  author,
  body,
  bytes,
  canonical,
  chapters,
  date,
  desc,
  email,
  esc,
  glossary,
  home,
  pictures,
  prettyDate,
  social,
  title,
} from "./story.mjs";
const xml = '<?xml version="1.0" encoding="utf-8"?>\n';
const xhtml = (label, inside) =>
  xml +
  '<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en" xml:lang="en"><head><title>' +
  esc(label) +
  '</title><link href="book.css" rel="stylesheet" type="text/css"/></head><body>' +
  inside +
  "</body></html>";
const toc = chapters
  .map(
    (h) =>
      '<li><a href="essay.xhtml#' +
      h.id +
      '">' +
      esc(h.text) +
      "</a>" +
      (h.items.length
        ? "<ol>" +
          h.items
            .map((s) => '<li><a href="essay.xhtml#' + s.id + '">' + esc(s.text) + "</a></li>")
            .join("") +
          "</ol>"
        : "") +
      "</li>"
  )
  .join("");
const chapter = xhtml(
  title,
  '<main epub:type="bodymatter"><article id="opening"><header><h1>' +
    esc(title) +
    '</h1><p><a rel="author" href="' +
    home +
    '">' +
    author +
    '</a> · <time datetime="' +
    date +
    '">' +
    prettyDate +
    "</time></p></header>" +
    body("epub") +
    "<footer><p>" +
    author +
    '</p><p><a href="' +
    canonical +
    '">Original essay</a> · <a href="' +
    email +
    '">Email Maksym</a> · <a href="terms.xhtml">Summary and glossary</a></p></footer></article></main>'
);
const css =
  "body{margin:0 4%;font:1em/1.58 serif;text-align:left}h1,h2,h3,h4,dt{font-weight:bold;line-height:1.2;break-after:avoid;page-break-after:avoid}h1{font-size:1.85em}h2{font-size:1.47em;margin:1.8em 0 .65em}h3{margin:1.5em 0 .5em}h4{margin:1em 0 .35em}p{margin:.8em 0}li{margin:.6em 0}ul,ol{padding-left:1.35em}pre{white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-all;font-size:.86em;border-left:.16em solid;padding-left:.8em}figure,.example{margin:1.25em 0;page-break-inside:avoid;break-inside:avoid}img,svg{display:block;width:100%;height:auto;margin:0 auto}img{background:#131817}.testing img{max-width:27em}figure svg{max-width:29em;background:#faf9f2}figcaption{font-size:.92em;line-height:1.5;margin-top:.7em}dd{margin:.4em 0 1.2em}footer{margin-top:1.8em}a{text-decoration:underline}";
const content = {
  "book.css": css,
  "essay.xhtml": chapter,
  "terms.xhtml": xhtml(
    "Summary and glossary",
    '<main epub:type="backmatter"><h1>Summary and glossary</h1>' + glossary + "</main>"
  ),
  "nav.xhtml": xhtml(
    "Contents",
    '<nav epub:type="toc" id="contents"><h1>Contents</h1><ol>' +
      toc +
      '<li><a href="terms.xhtml">Summary and glossary</a></li></ol></nav><nav epub:type="landmarks" hidden="hidden"><h2>Landmarks</h2><ol><li><a epub:type="bodymatter" href="essay.xhtml">Essay</a></li></ol></nav>'
  ),
};
const opf =
  xml +
  '<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="identifier" xml:lang="en"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="identifier">' +
  canonical +
  "</dc:identifier><dc:title>" +
  esc(title) +
  "</dc:title><dc:language>en</dc:language><dc:creator>" +
  author +
  "</dc:creator><dc:date>" +
  date +
  "</dc:date><dc:description>" +
  esc(desc) +
  "</dc:description><dc:source>" +
  canonical +
  '</dc:source><meta property="dcterms:modified">2026-12-13T00:00:00Z</meta><meta property="schema:accessMode">textual</meta><meta property="schema:accessMode">visual</meta><meta property="schema:accessModeSufficient">textual</meta><meta property="schema:accessibilitySummary">Reflowable text, descriptions of both drawings, a text explanation of the chart, hierarchical navigation and a plain-language glossary.</meta><meta property="schema:accessibilityHazard">none</meta>' +
  [
    "alternativeText",
    "tableOfContents",
    "structuralNavigation",
    "readingOrder",
    "displayTransformability",
  ]
    .map((s) => '<meta property="schema:accessibilityFeature">' + s + "</meta>")
    .join("") +
  '</metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="essay" href="essay.xhtml" media-type="application/xhtml+xml" properties="svg"/><item id="terms" href="terms.xhtml" media-type="application/xhtml+xml"/><item id="style" href="book.css" media-type="text/css"/>' +
  pictures
    .map((p) => '<item id="i-' + p.name + '" href="' + p.name + '.png" media-type="image/png"/>')
    .join("") +
  '</manifest><spine><itemref idref="essay"/><itemref idref="terms"/></spine></package>';
export function epub() {
  const zip = new yazl.ZipFile(),
    chunks = [];
  const done = new Promise((resolve, reject) => {
    zip.outputStream
      .on("data", (d) => chunks.push(d))
      .on("end", () => resolve(Buffer.concat(chunks)))
      .on("error", reject);
  });
  function add(name, v, compress = true) {
    zip.addBuffer(Buffer.from(v), name, {
      compress,
      mtime: new Date(2026, 11, 13, 0, 0),
      forceDosTimestamp: true,
    });
  }
  add("mimetype", "application/epub+zip", false);
  add(
    "META-INF/container.xml",
    xml +
      '<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="EPUB/package.opf" media-type="application/oebps-package+xml"/></rootfiles></container>'
  );
  add("EPUB/package.opf", opf);
  for (const [name, data] of Object.entries(content)) add("EPUB/" + name, data);
  for (const p of pictures) add("EPUB/" + p.name + ".png", bytes("art/" + p.name + ".png"));
  zip.end();
  return done;
}
