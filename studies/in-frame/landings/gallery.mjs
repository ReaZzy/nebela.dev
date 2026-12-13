import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { esc, read, uri, bytes, title } from "../edition/story.mjs";

const faces =
  [
    ["GSans", "geist", "100 900"],
    ["GMono", "geist-mono", "100 900"],
  ]
    .map(
      ([family, file, weight]) => `@font-face {
  font-family:${family};
  font-weight:${weight};
  font-display:swap;
  src:url(${uri("font/woff2", bytes("fonts/" + file + ".woff2"))}) format("woff2");
}`
    )
    .join("\n") +
  `
  /* ${read("landings/fonts/Geist-LICENSE.txt")} */
  @font-face {
    font-family:"Geist Pixel";
    font-display:swap;
    src:url(${uri("font/woff2", readFileSync(new URL("./fonts/GeistPixelVF.woff2", import.meta.url)))}) format("woff2");
  }
`;

const svg = (
  path
) => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;
const star = svg(
  '<path d="M12 3.2l2.7 5.6 6.2.9-4.5 4.4 1 6.2-5.4-2.9-5.5 2.9 1-6.2-4.4-4.4 6.2-.9z"/>'
);
const grid = svg('<path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z"/>');
const external = svg(
  '<path d="M13 4h7v7M20 4 9 15M9 5H5a1 1 0 0 0-1 1v13a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1v-5"/>'
);
const prev = svg('<path d="M19.5 12h-15m6-6-6 6 6 6"/>');
const next = svg('<path d="M4.5 12h15m-6-6 6 6-6 6"/>');
const desktop = svg('<rect x="2" y="4" width="20" height="13" rx="2"/><path d="M12 17v3M8 20h8"/>');
const phone = svg('<rect x="6" y="2" width="12" height="20" rx="2.4"/><path d="M11 19h2"/>');
const light = svg(
  '<circle cx="12" cy="12" r="4.25"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4m0-14.2-1.4 1.4M6.3 17.7l-1.4 1.4"/>'
);
const dark = svg('<path d="M20.9 13A9 9 0 0 1 11 3a9 9 0 1 0 9.9 10Z"/>');
const sources = `<a href="https://microsoft.design/articles/designing-michelangelus/" target="_blank" rel="noopener noreferrer">Michelangelus</a> <span>+</span> <a href="https://vercel.com/font" target="_blank" rel="noopener noreferrer">Geist Pixel</a>`;
const proper = { astra: "Astra", neon: "Neon" };

export function gallery(dest, designs) {
  const featured = designs.filter((d) => d.scene);
  const card = (
    d
  ) => `<article data-group="${d.group}" data-design="${d.id}" ${d.scene ? `data-scene="${d.scene}"` : "hidden"} ${d.references ? "data-pair" : ""}>
      <a class="open" href="study.html?design=${d.id}${d.scene ? "&amp;scene=" + d.scene : ""}" aria-label="Open ${d.id.toUpperCase()}, ${esc(d.name)}">
        <img alt="" width="1280" height="800" data-plate="${d.id}">
        <h2><span>${d.id.toUpperCase()}</span>${esc(d.name)}</h2>
      </a>
      <button class="save" aria-pressed="false" aria-label="Save ${esc(d.name)}" title="Save to shortlist">${star}</button>
      <p>${esc(d.description)}</p>
      ${d.references ? `<div class="sources">${sources}</div>` : d.scene ? `<div class="sources"><a href="https://vercel.com/font" target="_blank" rel="noopener noreferrer">Geist Pixel</a></div>` : ""}
    </article>`;
  const tab = (id, name, total) =>
    `<button data-filter="${id}" aria-pressed="${id === "current"}">${name}<span>${total}</span></button>`;
  const option = (d) =>
    `<option value="${d.id}">${d.id.toUpperCase()} &nbsp; ${esc(d.name)}</option>`;
  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>Landing pages · Maksym Nebela</title>
  <style>${faces}\n${read("landings/gallery.css")}</style>
</head>
<body>
  <main>
    <header>
      <div class="identity"><span class="byline">Maksym Nebela</span><h1>Landing pages</h1></div>
      <div class="options">
        <div class="views" role="group" aria-label="Preview size">
          <button data-size="desktop" aria-pressed="true" aria-label="Desktop previews" title="Desktop">${desktop}</button>
          <button data-size="mobile" aria-pressed="false" aria-label="Phone previews" title="Phone">${phone}</button>
        </div>
        <button id="theme" aria-label="Toggle theme">${light}${dark}</button>
      </div>
    </header>
    <nav aria-label="Filter designs">
      ${tab("current", "Refined", featured.length)}
      ${tab("all", "All", designs.length)}
      ${["neon", "astra"].map((group) => tab(group, proper[group], designs.filter((d) => d.group === group).length)).join("")}
      ${tab("pair", "Michelangelus + Pixel", designs.filter((d) => d.references).length)}
      ${tab("saved", "Shortlist", 0)}
    </nav>
    <p class="empty" hidden>Use the star beside a design to add it to your shortlist.</p>
    <section aria-label="Landing page designs">${designs.map(card).join("")}</section>
  </main>
  <dialog aria-label="Compare landing pages">
    <div class="toolbar">
      <button id="close" title="All designs (Esc)" aria-label="Back to designs">${grid}<span>All designs</span></button>
      <div class="step">
        <button id="previous" title="Previous design ([)" aria-label="Previous design">${prev}</button>
        <label class="picker">
          <span aria-hidden="true"></span>
          <select id="choose" aria-label="Select design">${designs.map(option).join("")}</select>
        </label>
        <button id="next" title="Next design (])" aria-label="Next design">${next}</button>
      </div>
      <div class="options">
        <button id="type" title="Try a different post title" aria-label="Try a different post title" aria-controls="titleRow" aria-expanded="false">Aa</button>
        <button id="compare" aria-pressed="false" title="Switch between this design and the original">Original</button>
        <button id="device" aria-label="Toggle phone layout" title="Change preview size">${desktop}${phone}</button>
        <button id="keep" class="save" aria-label="Save this design" aria-pressed="false">${star}</button>
        <a id="open" target="_blank" rel="noopener" title="Open without controls" aria-label="Open without controls in a new tab">${external}</a>
      </div>
    </div>
    <form id="titleRow" hidden>
      <label for="tryTitle">Preview title</label>
      <input id="tryTitle" maxlength="120" type="text" spellcheck="false" autocomplete="off" placeholder="${esc(title)}">
      <button type="reset">Reset</button>
    </form>
    <div class="stage"><iframe title="Maksym Nebela · Interactive landing page" allow="clipboard-write"></iframe></div>
    <div class="sr" id="status" role="status"></div>
  </dialog>
  <script>${read("landings/gallery.js")}</script>
</body></html>\n`;
  writeFileSync(join(dest, "index.html"), html);
}
