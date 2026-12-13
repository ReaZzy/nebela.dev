import { theme } from "../../kit.mjs";
import { archive, base, date, fit, focusPoint, frames, headline, photo } from "./tools.mjs";

// A six-letter stencil. Give all the letters one continuous horizon, even
// while the strip of thumbnails switches from one photograph to the next.
const lettering = [
  "M0 10V0H2.5L5.5 5.2V0H8V10H5.5L2.5 4.8V10Z",
  "M8.6 0H15.9V2.3H11.4V3.9H15.2V6H11.4V7.7H15.9V10H8.6Z",
  "M16.5 0H22.6L24.3 1.7V3.9L23.2 4.85L24.6 6.1V8.2L22.8 10H16.5ZM19.2 2.2V3.9H21.2L21.65 3.45V2.65L21.2 2.2ZM19.2 6V7.8H21.4L21.88 7.32V6.48L21.4 6Z",
  "M25.2 0H32.5V2.3H28V3.9H31.8V6H28V7.7H32.5V10H25.2Z",
  "M33.1 0H35.9V7.7H40V10H33.1Z",
  "M40.5 10L43.4 0H47.4L50.3 10H47.4L46.93 8.15H43.82L43.38 10ZM44.3 6H46.41L45.35 2Z",
].join("");
const stencil = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs><clipPath id="nebela-cut" clipPathUnits="objectBoundingBox"><path clip-rule="evenodd" transform="scale(${1 / 50.3} .1)" d="${lettering}"/></clipPath></defs>
</svg>`;
const mark = `<svg width="1em" height="1em" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true"><path d="M3 2h11v11h-2V5.5l-9 9L1.5 13l9-9H3z"/></svg>`;
const thumbnails = frames(
  (i, scene) => `<button data-pick="${i}" aria-label="Show ${scene.name}">
  <img data-frame="${i}" alt="" style="--crop:${focusPoint(scene)}"></button>`
);

export default {
  id: "a1",
  name: "Phototype",
  references: true,
  description: "Choose a thumbnail to print a different landscape across the letters of Nebela.",
  html: (post) => `<div class="cover phototype">
    ${stencil}
    <button class="name" data-character>Maksym</button>
    <div class="proofs" data-swipe role="group" aria-label="Landscapes">${thumbnails}</div>
    <nav><a href="#photos">Photos</a><a href="#about">About</a>${theme}</nav>
    <a class="word" href="#photos" data-swipe aria-label="Nebela · open photos"><span>${photo(0)}</span></a>
    <div class="issue">
      <span>Latest</span>${date(post)}
    </div>
    ${headline(post)}
    ${archive(mark)}
  </div>`,
  js: fit,
  css:
    base +
    `
    & .phototype {
      padding:3cqh 4.7cqw 2.5cqh;
      display:grid;
      grid-template-columns:16% minmax(0,1fr) 17%;
      grid-template-rows:12% 48% 32%;
      gap:4% 2%;
      grid-template-areas:"name proofs nav" "word word word" "issue title archive";
      --display:var(--michel);
      --tracking:-.045em;
      --headline-size:min(5.2cqw,14.4cqh);
      --leading:.97;
    }
    & .phototype .name {
      grid-area:name;
      place-self:center start;
      font:400 min(3.2cqw,8.4cqh)/1 var(--pixel);
      letter-spacing:-.055em;
    }
    & .phototype .proofs {
      grid-area:proofs;
      place-self:center;
      height:min(100%,4.5cqw);
      display:flex;
      justify-content:center;
      gap:clamp(2px,.46cqw,12px);
    }
    & .phototype .proofs button {
      position:relative;
      display:flex;
      align-items:center;
      width:min(3.5cqw,9cqh);
      transition:width .34s var(--ease);
    }
    & .phototype .proofs img { height:60%; transition:height .25s var(--ease), opacity .22s ease;opacity:.72 }
    & .phototype .proofs button:is(:hover,:focus-visible,[aria-pressed=true]) img { opacity:1;height:78% }
    & .phototype .proofs button[aria-pressed=true] { width:min(6cqw,15cqh) }
    & .phototype .proofs button[aria-pressed=true]::after {
      content:""; position:absolute; inset:auto 0 0; height:3px; background:var(--fresh);
    }
    & .phototype nav {
      grid-area:nav; width:max-content;
      display:flex;
      place-self:center end;
      align-items:center;
      gap:clamp(12px,1.9cqw,38px);
      font:500 var(--small)/1 GSans,sans-serif;
    }
    & .phototype nav a { padding-block:.55em }
    & .phototype .word { grid-area:word; display:block;overflow:hidden; }
    & .phototype .word span {
      display:block; width:100%;height:100%;
      background:var(--text);clip-path:url(#nebela-cut);
    }
    & .phototype .word img { opacity:.91;transition:scale .7s var(--ease),opacity .3s ease }
    & .phototype .word:hover img { scale:1.04;opacity:1 }
    & .phototype .issue {
      grid-area:issue;width:max-content;
      align-self:center;
      display:grid;
      gap:.4em;
      font:400 var(--tiny)/1 GMono,monospace;
      color:var(--dull);
    }
    & .phototype .issue span {
      font:400 min(2.1cqw,5.7cqh)/1.07 var(--pixel);
      color:var(--fresh);
      letter-spacing:-.045em;
    }
    & .phototype .type-bed { grid-area:title; }
    & .phototype .archive {
      grid-area:archive; place-self:center end; padding:.45em 0; font:400 min(2.1cqw,5.75cqh)/1 var(--pixel);
      letter-spacing:-.045em;
    }
    & .phototype .archive svg { width:.67em;height:.67em;color:var(--fresh) }
    & .phototype .archive:hover svg { translate:.13em -.13em }
    @container (min-width:740px) and (aspect-ratio>1.37) {
      & .phototype[data-view="evening"] .issue { translate:calc(15.5cqw - 100%) 0; }
    }
    @container (max-width:970px) and (aspect-ratio > 1.37) {
      & .phototype { grid-template-columns:16% minmax(0,1fr) 19%;padding-inline:3.75cqw; }
      & .phototype .proofs { translate:-2.2cqw }
      & .phototype nav { gap:1.65cqw }
    }
    @container (aspect-ratio <= 1.37) {
      & .phototype {
        grid-template-columns:1fr auto;
        grid-template-rows:11% 22% 12% 30% 13%;
        grid-template-areas:"name nav" "word word" "proofs proofs" "title title" "issue archive";
        gap:3% 2%;
        padding:3.5cqh 5.7cqw 1cqh;
        --headline-size:min(11.25cqw,13.2cqh);
      }
      & .phototype .name { font-size:min(7.6cqw,8cqh) }
      & .phototype nav { gap:clamp(12px,4cqw,32px);font-size:clamp(13px,3.8cqw,19px) }
      & .phototype .proofs { height:min(100%,12.5cqw);justify-self:stretch;gap:1.5cqw }
      & .phototype .proofs button { width:calc(10% - .8cqw);flex-grow:1 }
      & .phototype .proofs button[aria-pressed=true] { width:18% }
      & .phototype .issue { gap:.28em;font-size:clamp(11px,3.2cqw,16px) }
      & .phototype .issue span, & .phototype .archive { font-size:min(5.95cqw,5.7cqh) }
    }
    @container (aspect-ratio <= .86) {
      & .phototype {
        grid-template-rows:10% 18.5% 10.5% 35% 12%;
        row-gap:3.5%;
        --headline-size:min(12.4cqw,11cqh);
      }
    }
  `,
};
