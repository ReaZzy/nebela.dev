import { theme } from "../../kit.mjs";
import { archive, base, date, fit, frames, headline, photo } from "./tools.mjs";

// Row numbers and the photograph use the same eight steps: each line of
// the index is a handle for changing the print cut into the opposite edge.
const edge = frames(
  (i) => `,${74.8 - i * 4.1}cqw ${i * 12.5}%,${74.8 - i * 4.1}cqw ${(i + 1) * 12.5}%`
);
const places = frames(
  (
    i,
    scene,
    number
  ) => `<button data-pick="${i}" aria-label="Show ${number} ${scene.name}" style="--row:${i}">
  <span>${number}</span> ${scene.name}
</button>`
);
const enter = `<svg width=".78em" height=".78em" viewBox="0 0 16 16" aria-hidden="true" fill="currentColor">
  <path d="M4 0h12v12h-2V4h-2v2h-2v2H8v2H6v2H4v2H2v2H0v-2h2v-2h2v-2h2V8h2V6h2V4h2V2H4Z"/>
</svg>`;

export default {
  id: "a4",
  name: "Switchback",
  description: "Follow the stepped edge. Each place sets a new photograph behind the latest post.",
  html: (post) => `<div class="cover steps">
    <a class="backdrop" href="#photos" data-swipe>${photo(0)}</a>
    <div class="on-paper">
      <nav>
        <button data-character>Maksym Nebela</button>
        <a href="#photos">Photos</a>
        <a href="#about">About</a>
        ${theme}
      </nav>
      ${headline(post)}
      <div class="edition"><span>Latest post</span>${date(post)}</div>
    </div>
    <div class="places" role="group" aria-label="Photographs by place">${places}</div>
    ${archive(enter)}
  </div>`,
  js: fit,
  css:
    base +
    `
    & .steps {
      --headline-size:min(6.75cqw,19.5cqh);
      --leading:.96;
      --tracking:-.047em;
      --shape:1;
      --ink:#fafaf0;
      --link:#bbfc95;
    }
    & .steps .backdrop {
      position:absolute;
      display:block;
      width:74.8%;
      height:100%;
      background:#263732;
      clip-path:polygon(0 0${edge},0 100%);
    }
    & .steps .backdrop img { object-position:70% 41%;transition:scale .7s var(--ease); }
    & .steps .backdrop:hover img { scale:1.04 }
    & .steps .backdrop:focus-visible { outline-offset:-4px;outline-color:var(--ink) }
    & .steps .backdrop::after {
      content:"";
      position:absolute; inset:0;
      background:linear-gradient(97deg, #041512b8, #051a125c 61%, #051a1205 95%),
        linear-gradient(#05171450, transparent 26%, transparent 64%,#03170cb0);
    }
    & .steps .on-paper {
      position:absolute;
      inset:3% 50.8% 1.5% 4.4%;
      display:grid;
      grid-template-areas:"nav" "title" "date";
      grid-template-rows:16% minmax(0,1fr) 16%;
      color:var(--ink);
      pointer-events:none;
    }
    & .steps .on-paper :is(a,button) { pointer-events:auto; }
    & .steps .on-paper :is(a,button):is(:hover,:focus-visible) { color:var(--link);outline-color:var(--link); }
    & .steps nav {
      grid-area:nav;
      display:flex;align-items:center;
      justify-content:flex-start;gap:2.1cqw;
      font:510 var(--small)/1.1 GSans,sans-serif;
    }
    & .steps nav a { padding-block:.55em }
    & .steps [data-character] {
      white-space:nowrap;
      font:400 min(2.5cqw,6.6cqh)/1 var(--pixel);
      letter-spacing:-.043em;
      margin-right:auto;
    }
    & .steps .type-bed { grid-area:title; }
    & .steps .type-bed h1 {
      text-transform:uppercase;
      text-wrap:pretty;
    }
    & .steps .edition {
      grid-area:date;
      display:flex;align-items:baseline;align-self:center;gap:1.5em;
      font:400 var(--tiny)/1 GMono, monospace;
    }
    & .steps .edition span {
      font:400 min(1.95cqw,5.7cqh)/1 var(--pixel);
      color:var(--link);letter-spacing:-.035em;
    }
    & .steps .places {
      position:absolute;inset:0;
      pointer-events:none;
      display:grid;grid-template-rows:repeat(8,1fr);
    }
    & .steps .places button {
      pointer-events:auto;
      margin-left:calc(76.75cqw - 4.1cqw * var(--row));
      display:flex;align-items:center;
      gap:1.05cqw;
      width:max-content;
      white-space:nowrap;
      font:400 min(2.25cqw,6.6cqh)/1 var(--pixel);
      letter-spacing:-.05em;
    }
    & .steps .places button span {
      color:var(--dull);
      font:400 var(--tiny)/1 GMono,monospace;
      letter-spacing:-.04em;
    }
    & .steps .places button[aria-pressed=true],
    & .steps .places button[aria-pressed=true] span { color:var(--fresh) }
    & .steps .places button[aria-pressed=true]::before {
      content:""; position:absolute;
      translate:calc(-1.95cqw - 100%) 0;
      width:min(1.15cqw,3.8cqh);
      aspect-ratio:1;
      clip-path:polygon(0 0,100% 50%,0 100%);
      background:var(--link);
    }
    & .steps .places button span { transition:translate .3s var(--ease) }
    & .steps .places button:hover span { translate:-.25em 0; }
    & .steps .archive {
      position:absolute;
      bottom:2.6%;
      right:4.4%;
      padding-block:.3em;
      font:400 min(3.35cqw,8.6cqh)/1 var(--pixel);
      letter-spacing:-.065em;
    }
    & .steps .archive svg { color:var(--fresh) }
    & .steps .archive:hover svg { translate:.13em -.13em }
    /* Mirror the steps where the Alpine ridge meets the left edge. */
    @container (min-width:740px) and (aspect-ratio>2.05) {
      & .steps:is([data-view="evening"],[data-view="steam"]) .backdrop {
        clip-path:polygon(0 0${edge},24.6cqw 100%,24.6cqw 87.5%,20.5cqw 87.5%,20.5cqw 75%,16.4cqw 75%,16.4cqw 62.5%,0 62.5%);
      }
      & .steps:is([data-view="evening"],[data-view="steam"]) .on-paper {
        bottom:38%;
        grid-template-rows:24% minmax(0,1fr);
        grid-template-areas:"nav" "title";
      }
      & .steps:is([data-view="evening"],[data-view="steam"]) .edition {
        position:absolute;
        left:22cqw;
        top:calc(79cqh - 1em);
        flex-wrap:wrap;
        gap:1.2cqw;
        width:23cqw;
      }
    }
    @container (max-width:780px) {
      & .steps nav { width:max-content;gap:2.65cqw }
    }
    @container (aspect-ratio <= 1.45) {
      & .steps {
        --headline-size:min(10.75cqw,10.75cqh);
        --tracking:-.053em;
        display:grid;
        grid-template-rows:58% 27% 15%;
        grid-template-areas:"print" "where" "archive";
      }
      & .steps .backdrop {
        position:relative;
        grid-area:print;
        width:100%;
        clip-path:polygon(0 0,100% 0,100% 84%,93% 84%,93% 88%,86% 88%,86% 92%,79% 92%,79% 96%,72% 96%,72% 100%,0 100%);
      }
      & .steps .backdrop::after {
        background:linear-gradient(90deg, #041512b8, #051a125e),
          linear-gradient(#05171461, transparent 26%, transparent 64%,#03170cb0);
      }
      & .steps .on-paper {
        grid-area:print;inset:3% 5.2cqw 2% 5.2cqw;
        grid-template-rows:19% minmax(0,1fr) 19%;
      }
      & .steps nav { width:100%;gap:3.1cqw;font-size:clamp(12px,3.6cqw,18px) }
      & .steps [data-character] { font-size:min(5.1cqw,5.7cqh) }
      & .steps .edition { font-size:clamp(10px,2.95cqw,15px);gap:1em }
      & .steps .edition span { font-size:min(5cqw,5.5cqh) }
      & .steps .places {
        position:static;grid-area:where;
        grid-template-columns:repeat(2,minmax(0,1fr));
        grid-template-rows:repeat(4,1fr);
        grid-auto-flow:column;
        margin:1.4cqh 4cqw 0 5.2cqw;
        column-gap:3cqw;
      }
      & .steps .places button {
        width:100%;margin-left:0;gap:2.5cqw;
        font-size:min(5cqw,4.45cqh);
      }
      & .steps .places button span { font-size:clamp(10px,2.85cqw,15px); }
      & .steps .places button[aria-pressed=true]::before {
        translate:-3.3cqw 0; width:2.1cqw; background:var(--fresh);
      }
      & .steps .archive {
        position:static; grid-area:archive;
        place-self:center start;margin-left:5.2cqw;
        font-size:min(7.6cqw,7.3cqh);
      }
    }
  `,
};
