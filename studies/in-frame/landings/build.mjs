import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Script } from "node:vm";
import { emit } from "../edition/view.mjs";
import { writingPage } from "./writing.mjs";
import { gallery } from "./gallery.mjs";
import { places } from "../places.mjs";
import { latest } from "./kit.mjs";

// Only the shortlisted layouts appear in the opening comparison. Each
// one starts at a different place when opened from its gallery card.
const current = new Map([
  ["n5", "cottage"],
  ["n4", "saxer"],
  ["a5", "evening"],
]);
const source = fileURLToPath(new URL(".", import.meta.url));
const dest = join(source, "../dist/landings");
const read = (file) => readFileSync(join(source, file), "utf8");
const serialize = (records) => JSON.stringify(records).replaceAll("<", "\\u003c");

function localFonts(paired = true) {
  const fonts = paired ? ["Regular", "Italic", "Bold", "BoldItalic"] : [];
  const pixel = readFileSync(join(source, "fonts/GeistPixelVF.woff2")).toString("base64");
  const faces = fonts.map((style) => {
    const file = "fonts/Michelangelus-" + style + ".ttf";
    const fullName = "Michelangelus " + style.replace("BoldItalic", "Bold Italic");
    const local = 'local("' + fullName + '"),local("Michelangelus-' + style + '")';
    const extra = style === "Regular" ? 'local("Michelangelus"),' : "";
    const path = existsSync(join(dest, file)) ? ',url("' + file + '") format("truetype")' : "";
    return `@font-face {
      font-family: Michelangelus;
      font-style: ${style.includes("Italic") ? "italic" : "normal"};
      font-weight: ${style.includes("Bold") ? 700 : 400};
      font-display: swap;
      src: ${extra}${local}${path};
    }`;
  });
  return (
    faces.join("\n") +
    `
    /* ${read("fonts/Geist-LICENSE.txt")} */
    @font-face {
      font-family:"Geist Pixel";
      font-display: swap;
      src: url(data:font/woff2;base64,${pixel}) format("woff2");
    }`
  );
}

async function concepts(group) {
  const designs = (await import("./" + group + "/v2/index.mjs")).default;
  for (const [i, d] of designs.entries()) {
    if (d.id !== group[0] + (i + 1) || !d.name || !d.css || !d.html) {
      throw new Error("Missing or invalid concept for " + group + " at " + (i + 1));
    }
  }
  return designs.map((d) => ({ ...d, group, html: d.html(latest) }));
}

// The comparison is an independent build. Never overwrite the study in dist/index.html.
function original() {
  if (process.env.LANDING_BASE) return readFileSync(process.env.LANDING_BASE, "utf8");
  const dir = mkdtempSync(join(tmpdir(), "in-frame-"));
  const file = join(dir, "index.html");
  try {
    execFileSync(process.execPath, [join(source, "../build.mjs"), file]);
    return readFileSync(file, "utf8");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function checked(html, file) {
  for (const script of html.matchAll(
    /<script(?! [^>]*type="application)[^>]*>([\s\S]*?)<\/script>/g
  ))
    new Script(script[1], { filename: file });
  return html;
}

// Only the comparison copies get these labels. Reader fragments and
// the underlying heading hierarchy continue to work in the normal way.
function readerLabels(base) {
  return base
    .replaceAll(">Chapters<", ">Contents<")
    .replaceAll('aria-label="Chapters"', 'aria-label="Contents"')
    .replaceAll('aria-label="Open chapters"', 'aria-label="Open contents"');
}

function assemble(base, designs) {
  // Adapt the study's private photo controller inside the standalone build.
  // No changes to the site, terrain drawing, timeline or character code.
  const adapt = (needle, replacement) => {
    if (!base.includes(needle)) throw Error("Landing adapter needs an update for " + needle);
    base = base.replace(needle, () => replacement);
  };
  // The single-post reader expects a pull quote for its shared animation.
  // Some covers only have a headline. Keep normal navigation in that case.
  base = base.replace(
    "const from = move ? prepareMove(reading) : null;",
    'const from = move && $(".pull", hero) ? prepareMove(reading) : null;'
  );
  adapt(
    "choosePlace(0, false);",
    `const startingPlace = new URLSearchParams(location.search).get("scene");
    choosePlace(Math.max(0, places.findIndex(place => place.id === startingPlace)), false);`
  );
  adapt(
    "label.onclick = album;",
    `label.onclick = album;
    $("#writing").addEventListener("landingpick", e => {
      if (!Number.isInteger(e.detail) || e.detail < 0 || e.detail >= places.length) return;
      if (e.detail !== pick) stepPlace(e.detail - pick);
      if (pick === e.detail) e.preventDefault();
    });`
  );
  adapt(
    "if (!readingNow()) inkGesture(pen);",
    'const activePen = $(".penArrow", articleLink); if (activePen && !readingNow()) inkGesture(activePen);'
  );
  adapt(
    'const thumb = $(".printPhoto img", hero);',
    `const thumb = $('#writing img[data-photo="0"]', hero) || $('#writing img[data-current-photo]', hero) || $(".printPhoto img", hero);
    const tilt = thumb?.hasAttribute("data-original") ? 0 : -7;`
  );
  // The selected frame opens straight from the rail, with the original
  // stack's rotation preserved for the comparison view.
  base = base.replace(
    "thumb.dataset.photo === current.dataset.photo",
    "(thumb.dataset.original || thumb.dataset.photo) === current.dataset.photo"
  );
  adapt("settleElement(current, source, -7)", "settleElement(current, source, tilt)");
  base = base.replaceAll('rotate: "-7deg"', 'rotate: tilt + "deg"');
  base = readerLabels(base);
  const scenes = places.map(({ id, name, alt }) => ({ id, name, alt }));
  const data = designs.map(({ id, name, html, css, references }) => ({
    id,
    name,
    html,
    css,
    references,
  }));
  const init = designs.map(({ id, js }) => `case "${id}": {\n${js || ""}\nbreak;\n}`).join("\n");
  const prepare = `<script>
      (() => {
        const choices = ${serialize(data)};
        const scenes = ${serialize(scenes)};
        const commonCSS = ${serialize(read("landing.css") + "\n" + read("sections.css"))};
        ${read("neon/v2/fit.js")}
        function enhance(id, writing, signal) {
          if (id.startsWith("n")) fitNeon(writing, signal);
          switch (id) {
            ${init}
          }
        }
        ${read("prepare.js").replace("/* photos */", () => read("photographs.js"))}
      })();
    </script>`;
  // Set the chosen print before any study scripts save references to headline or arrow.
  const at = base.indexOf("</head>");
  const setup = base.indexOf("<script", base.indexOf('id="writing"'));
  if (at < 0 || setup < at) throw new Error("Study markup changed");
  return (
    base.slice(0, at) +
    `<style id="landing-faces">${localFonts(designs.some((d) => d.references))}</style>\n` +
    base.slice(at, setup) +
    prepare +
    "\n    " +
    base.slice(setup)
  );
}

const group = process.argv[2];
if (group && !["neon", "astra", "original"].includes(group)) throw new Error("Unknown set");
mkdirSync(dest, { recursive: true });
const base = checked(original(), "original.html");
if (!process.env.LANDING_BASE && (!group || group === "original")) {
  const edition = (body) =>
    readerLabels(body).replace(
      "</head>",
      () => `<style>${localFonts()}\n${read("sections.css")}</style></head>`
    );
  const blog = checked(edition(await writingPage(base)), "blog.html");
  writeFileSync(join(dest, "original.html"), base);
  emit(dest);
  for (const name of ["article.html", "essay.html"]) {
    const document = join(dest, name);
    if (existsSync(document)) writeFileSync(document, edition(readFileSync(document, "utf8")));
  }
  writeFileSync(join(dest, "blog.html"), blog);
}
if (group !== "original") {
  const groups = group ? [group] : ["neon", "astra"];
  const all = (await Promise.all(groups.map(concepts))).flat();
  const designs = [
    ...[...current.keys()].flatMap((id) => all.filter((d) => d.id === id)),
    ...all
      .filter((d) => !current.has(d.id))
      .sort((a, b) => a.id.slice(1) - b.id.slice(1) || a.group.localeCompare(b.group)),
  ];
  const file = join(dest, (group || "study") + ".html");
  writeFileSync(file, checked(assemble(base, designs), file));
  console.log("Wrote " + file);
  if (!group) {
    // Keep a direct, full-window entry point for the chosen layout.
    const selected = designs.filter(({ id }) => id === "n5");
    writeFileSync(join(dest, "n5.html"), checked(assemble(base, selected), "n5.html"));
    const labels = designs.map(({ id, group, name, description, references }) => ({
      id,
      group,
      name,
      description,
      references: !!references,
      scene: current.get(id),
    }));
    writeFileSync(join(dest, "designs.json"), JSON.stringify(labels, null, 2));
    gallery(dest, labels);
  }
}
