import { keepPunctuation } from "./edition/punctuation.mjs";
import { emit, markup, client, css, themeButton, themeHead, alternates } from "./edition/view.mjs";
import { textBody } from "./edition/story.mjs";
import { places } from "./places.mjs";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, extname, join, resolve } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), "utf8").trim();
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
// Everything is embedded so canvas reads also work from a local file.
const scripts = (names) => names.map((name) => read("script/" + name + ".js")).join("\n;\n");
const code = [
  "(()=>{'use strict';",
  "const places=" + JSON.stringify(places) + ";",
  "const lettering=" +
    JSON.stringify(textBody.replace(/\s+/g, " ")).replaceAll("<", "\\u003c") +
    ";",
  scripts(["rolls", "reader", "photo-footer", "gallery", "pages", "navigation"]),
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
    "photos",
    "story",
    "events",
    "boot",
    "replay",
    "arrows",
  ]),
  "})();})()",
].join("\n");
const byline = read("art/marks/L1-field-notes.svg").replace('role="img"', 'aria-hidden="true"');
const parts = {
  edition: markup(),
  readerScript: client({ combined: true }),
  themeHead,
  alternates,
  themeButton: themeButton.replace("<button ", '<button id="tone" '),
  photographer: cast.photo,
  editor: read("editor.template.html"),
  signature: byline,
  sceneTitle: characters[0][2],
  selections: places
    .map(({ id }) => `<img alt="" id="cut-${id}" src="{{art/landscape/${id}.png}}" />`)
    .join("\n"),
  plates: places
    .map(
      ({ id, file }) =>
        '<img alt="" id="p' +
        id +
        '" src="{{photos/' +
        (file === "glacier" ? "" : "selected/") +
        file +
        '.jpg}}" />'
    )
    .join("\n"),
  styles:
    [
      "layout",
      "reading",
      "home",
      "window",
      "boot",
      "arrows",
      "skylight",
      "about",
      "gallery",
      "photo-footer",
      "interaction",
    ]
      .map((name) => read("style/" + name + ".css"))
      .join("\n") +
    css +
    read("edition/window.css") +
    "\n#space[hidden]{display:none!important}",
  script: code,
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
const document = keepPunctuation(read("index.template.html"))
  .replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(parts, name)) throw new Error(name);
    return parts[name];
  })
  .replace(/\{\{([\w/.-]+)\}\}/g, (_, file) => asset(file));
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, document + "\n");
if (!process.argv[2]) emit(dirname(output));
console.log("Wrote " + output);
