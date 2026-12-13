import { theme, arrow } from "../../kit.mjs";
import { archive, base, date, fit, focusPoint, frames, headline } from "./tools.mjs";

// Consecutive panes meet on alternating high and low creases. The open
// print gets more room, without introducing a second copy of the image.
const folds = frames(
  (i, scene) => `<button data-pick="${i}" aria-label="Show ${scene.name}">
  <span class="print">
    <img data-frame="${i}" style="--crop:${focusPoint(scene)}" alt="">
    <span class="where">${scene.name} ${arrow}</span>
  </span>
</button>`
);
const pages = `<svg width="1.18em" height="1em" viewBox="0 0 34 29" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.1">
  <path d="M1 6 16 1l17 5-17 5Z"/><path d="m1 12 15 5 17-5"/><path d="m1 18 15 5 17-5"/>
</svg>`;

export default {
  id: "a3",
  name: "Concertina",
  description: "Unfold any of the eight prints. Select the open print again to see it full size.",
  html: (post) => `<div class="cover concertina">
    <button class="name" data-character>Maksym Nebela</button>
    <nav><a href="#about">About</a>${theme}</nav>
    <div class="edition"><span>Latest</span>${date(post)}</div>
    ${headline(post)}
    ${archive("", pages)}
    <div class="film" data-swipe role="group" aria-label="Choose a print">${folds}</div>
    <a class="open" href="#photos">Photos ${arrow}</a>
  </div>`,
  js:
    fit +
    `
    const album = writing.querySelector(".open");
    writing.querySelector(".film").addEventListener("click", event => {
      if (!event.target.closest('button[aria-pressed=true]')) return;
      event.preventDefault();
      album.click();
    });
  `,
  css:
    base +
    `
    & .concertina {
      display:grid;
      grid-template-areas:"name title date" "nav title archive" "open film film";
      grid-template-columns:16% minmax(0,1fr) 17%;
      grid-template-rows:24% 19% 51%;
      gap:3% 3%;
      padding:4.7cqh 4.7cqw 2.5cqh;
      --headline-size:min(5.2cqw,14.4cqh);
      --leading:.96;
      --tracking:-.062em;
      --shape:1;
    }
    & .concertina .name {
      grid-area:name;
      place-self:center start;
      width:3.64em;
      font:400 min(4.05cqw,11.8cqh)/.91 var(--pixel);
      letter-spacing:-.06em;
      color:var(--fresh);
      overflow-wrap:normal;
    }
    & .concertina .name:hover { color:var(--text); }
    & .concertina nav {
      grid-area:nav;
      display:flex;align-items:center;gap:1.55cqw;
      font:510 var(--small)/1.15 GSans, sans-serif;
    }
    & .concertina nav a { padding-block:.45em }
    & .concertina .type-bed { grid-area:title; }
    & .concertina .edition {
      grid-area:date; place-self:center end;
      display:grid; gap:.3em;
      text-align:right;
      color:var(--dull);
      font:400 var(--tiny)/1 GMono, monospace;
    }
    & .concertina .edition span {
      font:400 min(1.95cqw,5.8cqh)/1 var(--pixel);
      letter-spacing:-.045em;
      color:var(--fresh);
    }
    & .concertina .archive,& .concertina .open {
      display:flex;
      align-items:center;
      padding-block:.42em;
      font:400 min(2.07cqw,6cqh)/1 var(--pixel);
      letter-spacing:-.04em;
    }
    & .concertina .archive { grid-area:archive;place-self:center end; }
    & .concertina .open { grid-area:open;place-self:center start;gap:.45em }
    & .concertina .archive svg,& .concertina .open svg { color:var(--fresh) }
    & .concertina .open svg { rotate:-45deg }
    & .concertina .film {
      grid-area:film;
      display:flex;align-items:stretch;
      gap:0;
      --lift:12%;
    }
    & .concertina .film button {
      position:relative;
      display:block;
      flex:1 1 0%;
      transition:flex-grow .48s var(--ease), translate .33s var(--ease);
    }
    & .concertina .film button[aria-pressed=true] { flex-grow:3.85;cursor:zoom-in }
    & .concertina .film button:is(:hover,:focus-visible) { z-index:1;translate:0 -1.6% }
    & .concertina .print {
      display:block;
      position:absolute;
      inset:0 -.4px;
      overflow:hidden;
      clip-path:polygon(0 var(--lift),100% 0,100% calc(100% - var(--lift)),0 100%);
    }
    & .concertina .film button:nth-child(even) .print {
      clip-path:polygon(0 0,100% var(--lift),100% 100%,0 calc(100% - var(--lift)));
    }
    & .concertina .print::after {
      content:""; position:absolute; inset:0;
      background:linear-gradient(90deg, #020e1180, #0213160d), linear-gradient(0deg,#020b1399, transparent 40%);
      opacity:.44;
      transition:opacity .4s var(--ease);
    }
    & .concertina .film button:nth-child(even) .print::after {
      background:linear-gradient(270deg, #020e1199, #02131640), linear-gradient(0deg,#020b1399, transparent 40%);
    }
    & .concertina .film button[aria-pressed=true] .print::after {
      background:linear-gradient(0deg,#020b13ab, transparent 47%);
      opacity:1;
    }
    & .concertina .print img { transition:scale .64s var(--ease) }
    & .concertina .film button:hover img { scale:1.048 }
    & .concertina .where {
      position:absolute; bottom:15%;left:8%;
      display:flex; align-items:center;gap:.5em;
      opacity:0;
      translate:0 6px;
      transition:opacity .12s ease, translate .18s ease;
      white-space:nowrap; color:white;z-index:1;
      font:400 min(1.65cqw,4.7cqh)/1 var(--pixel);
      letter-spacing:-.038em;
    }
    & .concertina .where svg { rotate:-45deg; }
    & .concertina .film button[aria-pressed=true] .where {
      opacity:1; translate:0 0;
      transition:opacity .23s .13s ease, translate .26s .13s var(--ease);
    }
    @container (min-width:740px) and (aspect-ratio>1.65) {
      & .concertina[data-view="evening"] .open { translate:0 -15cqh }
    }
    @container (aspect-ratio <= 1.65) {
      & .concertina {
        grid-template-areas:"name name nav" "title title title" "date archive open" "film film film";
        grid-template-columns:35% minmax(0,1fr) 23%;
        grid-template-rows:12% 33% 11% 35%;
        padding:3cqh 5.5cqw 1cqh;
        column-gap:1.5%;
        --headline-size:min(8.7cqw,11cqh);
      }
      & .concertina .name { font-size:min(6.7cqw,8.35cqh);width:auto;white-space:nowrap }
      & .concertina nav { justify-content:flex-end;gap:1.7cqw;font-size:clamp(13px,3.8cqw,19px) }
      & .concertina .edition { place-self:center start;text-align:left; font-size:clamp(10px,2.95cqw,15px) }
      & .concertina .archive { justify-self:start }
      & .concertina .open { justify-self:end }
      & .concertina .edition span, & .concertina .archive,& .concertina .open { font-size:min(4.7cqw,5.5cqh) }
      & .concertina .where { font:500 clamp(11px,3cqw,20px)/1 GSans,sans-serif;bottom:15%; }
      & .concertina .film button[aria-pressed=true] { flex-grow:4.25 }
    }
    @container (aspect-ratio <= .95) {
      & .concertina {
        grid-template-rows:10% 33% 11% 34%;
        row-gap:4%; --headline-size:min(11.25cqw,11cqh);
      }
      & .concertina .name { font-size:min(7cqw,7.4cqh) }
    }
    @container (max-width:350px) {
      & .concertina { grid-template-columns:31% minmax(0,1fr) 23%; padding-inline:4.8cqw }
      & .concertina .film button[aria-pressed=true] { flex-grow:4.55 }
    }
  `,
};
