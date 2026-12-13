import { actionRow, postBody, railFrames, gridStyle } from "./landings/neon/v2/n5.mjs";
import { latest } from "./landings/kit.mjs";
import { sections } from "./edition/branding.mjs";
import { transformSync } from "esbuild";
import { keepPunctuation } from "./edition/punctuation.mjs";
import {
  emit,
  markup,
  standaloneFiles,
  staticFiles,
  client,
  css,
  themeButton,
  themeHead,
  alternates,
} from "./edition/view.mjs";
import { bytes, screenFonts, textBody, uri } from "./edition/story.mjs";
import { cards, pageInfo, shareHead } from "./edition/ridgeline.mjs";
import { archive, archiveHTML } from "./edition/archive.mjs";
import { preparePhotos, prepareGallery, photoFile } from "./edition/photos.mjs";
import { places } from "./places.mjs";
import { rolls } from "./script/rolls.js";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), "utf8").trim();
// The multi-design comparison still needs its unmodified measuring surface.
// It is never constructed by the reader-facing build.
const comparing = process.env.IN_FRAME_COMPARISON === "1";
const output = resolve(process.argv[2] || join(here, "dist/index.html"));

// Keep the controls, tooltips, shortcuts and on-stage figure in the same order.
const characters = [
  [
    "travel",
    "Travel",
    "What’s over there?",
    "Hold to look ahead. Tap either edge to travel on.",
    "daypack",
  ],
  [
    "photo",
    "Photo",
    "Waiting for the light.",
    "Point to a view. Hold to look through the lens.",
    "camera",
  ],
  ["run", "Run", "Just to the next hill.", "Tap to jump. Hold to pick up the pace.", "run"],
  [
    "code",
    "Code",
    "One line at a time.",
    "Tap the hill or press i to type. Enter prints your line.",
    "code",
  ],
];
const cast = Object.fromEntries(
  characters.map(([id, , , , file]) => [
    id,
    read("art/" + file + ".svg").replace('role="img"', 'aria-hidden="true"'),
  ])
);

// Two closures keep the reader's state and the animation clock private.
// The portable build also embeds the gallery, scene plates and downloads.
const scripts = (names) => names.map((name) => read("script/" + name + ".js")).join("\n;\n");
const code = [
  "(()=>{'use strict';",
  "const pageInfo=" + JSON.stringify(pageInfo).replaceAll("<", "\\u003c") + ";",
  "const places=" + JSON.stringify(places) + ";",
  "const lettering=" +
    JSON.stringify(textBody.replace(/\s+/g, " ")).replaceAll("<", "\\u003c") +
    ";",
  "const rolls=" + JSON.stringify(rolls) + ";",
  scripts(["press", "reader", "photo-footer", "gallery", "pages", "navigation"]),
  ";(function(){",
  "const roles=" +
    JSON.stringify(characters.map((row) => row.slice(0, 4))) +
    ",cast=" +
    JSON.stringify(cast) +
    ";",
  scripts([
    "base",
    "print",
    "land",
    "skylight",
    "scenery",
    "rig",
    "terrain",
    "words",
    "foley",
    "motion",
    comparing ? "../landings/stack" : "rail",
    "photos",
    "story",
    "events",
    "boot",
    "replay",
    ...(comparing ? ["arrows"] : []),
  ]),
  ";(" +
    read("edition/archive.js") +
    ")({ place: () => places[pick], coverView: () => map, text: lettering, paused: () => isPaused, pause: switchMotion });",
  "})();})()",
].join("\n");
const placeholder = 'src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs="';
const byline = read("art/marks/L1-field-notes.svg").replace('role="img"', 'aria-hidden="true"');
const [oldLead, oldActions] = comparing
  ? read("landings/reference.html")
      .replace("{{summary}}", latest.description)
      .split("<!-- actions -->")
  : [];
const parts = {
  entry: "writing",
  shareHead: shareHead("home"),
  coverStart: comparing ? "" : '<div class="cover">',
  coverEnd: comparing ? "" : "</div>",
  coverClass: comparing ? "" : " n5",
  latestArticle: comparing
    ? oldLead
    : `<main id="writing" hidden class="lead n5-body" aria-labelledby="writingTitle">${postBody(latest)}</main>`,
  photoRail: comparing
    ? ""
    : `<section class="film" aria-label="Landscape photographs"><div class="n5-roll" data-swipe="vertical" role="toolbar" aria-orientation="vertical" aria-label="Choose a landscape">${railFrames.replaceAll("<img ", "<img " + placeholder + " ")}</div></section>`,
  coverActions: comparing ? oldActions : actionRow(true),
  edition: markup(),
  archive: archive(true),
  cv: uri("application/pdf", bytes("exports/maksym-nebela-cv.pdf")),
  readerScript: client({ combined: true }),
  themeHead,
  alternates,
  themeButton: themeButton.replace("<button ", '<button id="tone" '),
  photographer: cast.photo,
  editor: read("editor.template.html"),
  signature: comparing ? byline : '<span class="by-name">Maksym Nebela</span>',
  sceneTitle: characters[0][2],
  styles:
    [
      "layout",
      "reading",
      "home",
      "window",
      "boot",
      ...(comparing ? ["arrows"] : []),
      "skylight",
      "about",
      "gallery",
      "photo-footer",
      "interaction",
    ]
      .map((name) => {
        const file = read("style/" + name + ".css");
        return name === "layout" && !comparing
          ? screenFonts + file.slice(file.indexOf("body {"))
          : file;
      })
      .join("\n") +
    css +
    read("edition/window.css") +
    read("edition/archive.css") +
    (comparing
      ? ""
      : sections + read("style/viewfinder.css").replace("/* grid */", () => gridStyle(true))) +
    "\n#space[hidden]{display:none!important}",
};
const types = {
  ".woff2": "font/woff2",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".png": "image/png",
  ".md": "text/markdown;charset=utf-8",
};
function asset(file) {
  const type = types[extname(file)];
  if (!type || file.includes("..")) throw new Error("Unknown asset " + file);
  return "data:" + type + ";base64," + readFileSync(join(here, file)).toString("base64");
}
const folder = dirname(output);
const galleryFiles = new Map(
  rolls.flatMap((roll) => roll.pics.map(({ src }) => [src, "photos/gallery/" + src + ".webp"]))
);
const template = keepPunctuation(read("index.template.html"));
function minify(source, loader = "js") {
  return transformSync(source, {
    loader,
    minify: true,
    charset: "utf8",
    legalComments: "inline",
    target: "es2022",
  }).code;
}

function assemble(portable, gallery) {
  // A browser can speculatively fetch img[src] even in an inert template.
  // Keep the album data inert until the visitor chooses a photograph.
  const albums = Array.from(galleryFiles, ([id, path]) => {
    const item = gallery.get(path);
    const size = ' data-ratio="' + item.width / item.height + '"';
    const thumb = portable ? "" : ' data-thumb="' + item.thumbnail + '"';
    return `<span id="p${id}" data-full="${portable ? asset(path) : path}"${thumb}${size}></span>`;
  }).join("\n");
  function assets(source) {
    return source.replace(/\{\{([\w/.-]+)\}\}/g, (_, file) => asset(file));
  }
  const styles = assets(parts.styles);
  const values = {
    ...parts,
    albums,
    stylesheet: "<style>\n" + styles + "\n</style>",
    // Decode the embedded typefaces while parsing the essay, before measuring N5.
    prime:
      '<script id="prime-ink">for(const f of ["Geist Pixel","GSans","GMono"])document.fonts.load("16px "+f).catch(()=>{});</script>',
    application: "<script>\n" + code + "\n</script>",
    selections: places
      .map(
        ({ id }) =>
          `<img alt="" id="cut-${id}" decoding="async" ${portable ? 'src="' + asset("art/landscape/" + id + ".png") + '"' : placeholder}>`
      )
      .join("\n"),
    plates: places
      .map((p) => {
        const id = p.id;
        const src = portable
          ? 'src="' + asset(photoFile(p)) + '"'
          : `${placeholder} data-full="photos/${id}.jpg" data-thumb="photos/${id}-thumb.webp" data-plate="photos/${id}"`;
        return `<img alt="" id="p${id}" decoding="async" ${src}>`;
      })
      .join("\n"),
  };
  if (!portable) {
    const images = JSON.parse(read("edition/trails.json")).map(({ img, ...route }) => {
      const file = "photos/trail-" + route.surface + ".png";
      writeFileSync(join(folder, file), Buffer.from(img.split(",")[1], "base64"));
      return { ...route, img: file };
    });
    values.edition = markup({ files: staticFiles, images });
    values.cv = "maksym-nebela-cv.pdf";
    // Let the browser fetch and compile the interaction code while it
    // parses the actual essay. Keep the font licences with the typefaces.
    const licensed = styles.replaceAll("/*\nCopyright", "/*!\nCopyright");
    writeFileSync(join(folder, "in-frame.js"), minify(code));
    values.readerScript = minify(client({ combined: true, images }));
    values.stylesheet =
      '<link rel="preload" href="in-frame.js" as="script">\n    <style>' +
      minify(licensed, "css") +
      "</style>";
    values.application = '<script src="in-frame.js"></script>';
  }
  return (
    assets(
      template.replace(/\{\{(\w+)\}\}/g, (_, name) => {
        if (!Object.hasOwn(values, name)) throw new Error(name);
        return values[name];
      })
    ) + "\n"
  );
}
// Prefix local HTML links only. A <base> here would redirect chapter
// and footnote fragments to the root document.
function nestedPage(html, path) {
  const prefix = "../".repeat(path.split("/").filter(Boolean).length);
  return html.replace(
    /(<(?:a|img|link|script)\b[^>]*?\s(?:href|src)=")(?![a-z]+:|#|\/)/gi,
    (_, attr) => attr + prefix
  );
}
mkdirSync(folder, { recursive: true });
if (process.argv[2]) {
  const gallery = await prepareGallery(galleryFiles.values());
  writeFileSync(output, assemble(true, gallery));
} else {
  const cottage = await preparePhotos(folder);
  const gallery = await prepareGallery(galleryFiles.values(), folder);
  emit(folder);
  for (const [name, data] of [
    [staticFiles.pdf, standaloneFiles.pdf],
    [staticFiles.epub, standaloneFiles.epub],
    ["maksym-nebela-cv.pdf", parts.cv],
  ]) {
    writeFileSync(
      join(folder, name + ".js"),
      `for(const a of document.querySelectorAll('a[download][href="${name}"]')) a.href="${data}";\n`
    );
  }
  copyFileSync(join(here, "exports/maksym-nebela-cv.pdf"), join(folder, "maksym-nebela-cv.pdf"));
  const blog = archiveHTML(cottage);
  writeFileSync(join(folder, "blog.html"), blog);
  writeFileSync(join(folder, "portable.html"), assemble(true, gallery));
  const cover = assemble(false, gallery);
  writeFileSync(output, cover);
  // Static readers and crawlers see the chosen card in the initial response.
  // Keep the flat, offline files and their fragment links working as before.
  for (const card of cards) {
    const image = join(folder, card.file);
    mkdirSync(dirname(image), { recursive: true });
    copyFileSync(join(here, "exports", card.file), image);
    if (!card.path) continue;
    const entry =
      card.id === "article"
        ? read("dist/article.html")
        : card.id === "blog"
          ? blog
          : cover
              .replace('data-entry="writing"', 'data-entry="' + card.view + '"')
              .replace(parts.shareHead, () => shareHead(card.id));
    const nested = join(folder, card.path);
    mkdirSync(nested, { recursive: true });
    writeFileSync(join(nested, "index.html"), nestedPage(entry, card.path));
  }
  mkdirSync(join(folder, "landings"), { recursive: true });
  copyFileSync(join(folder, "portable.html"), join(folder, "landings/n5.html"));
}
console.log("Wrote " + output);
