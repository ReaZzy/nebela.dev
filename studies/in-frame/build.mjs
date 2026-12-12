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
  ["photo", "Photo", "One more frame.", "Tap the photographer to open the camera.", "camera"],
  [
    "rain",
    "Rain",
    "Just a bit windy.",
    "Hold the ridge to blow him over. Swipe to change the wind.",
    "rain",
  ],
  ["run", "Run", "Just to the next hill.", "Tap to jump. Hold to pick up the pace.", "run"],
  [
    "code",
    "Code",
    "One line at a time.",
    "Tap the hill or press i to type. Enter prints your line.",
    "code",
  ],
  [
    "rest",
    "Rest",
    "I’ll stay a little longer.",
    "Tap to watch the sunset. Drag the sun along the ridge.",
    "rest",
  ],
];
const controls = characters
  .map(
    ([id, label, , hint], i) =>
      '<button data-kind="' +
      id +
      '" aria-pressed="' +
      (i === 0) +
      '" title="' +
      hint +
      '" aria-keyshortcuts="' +
      (i + 1) +
      '">' +
      label +
      "</button>"
  )
  .join("\n");
const cast = Object.fromEntries(
  characters.map(([id, , , , file]) => [
    id,
    read("art/" + file + ".svg").replace('role="img"', 'aria-hidden="true"'),
  ])
);

// Two closures keep the reader's state and the animation clock private.
// Everything is embedded so canvas reads also work from a local file.
const scripts = (names) => names.map((name) => read("script/" + name + ".js")).join("\n\n");
const code = [
  "(()=>{'use strict';",
  scripts(["reader", "gallery", "pages", "bookmark", "background", "navigation"]),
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
    "rig",
    "acts",
    "rest",
    "words",
    "foley",
    "motion",
    "photos",
    "depth",
    "camera",
    "story",
    "events",
  ]),
  "})();})()",
].join("\n");
const parts = {
  controls,
  camera: read("camera.template.html"),
  signature: read("art/signature.svg"),
  eyewear: read("art/eyewear.svg"),
  styles: ["layout", "reading", "home", "camera", "window"]
    .map((name) => read("style/" + name + ".css"))
    .join("\n"),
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
const document = read("index.template.html")
  .replace(/\{\{(\w+)\}\}/g, (_, name) => {
    if (!Object.hasOwn(parts, name)) throw new Error(name);
    return parts[name];
  })
  .replace(/\{\{([\w/.-]+)\}\}/g, (_, file) => asset(file));
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, document + "\n");
console.log("Wrote " + output);
