import { theme } from "../../kit.mjs";
import { smallPrints } from "../../miniatures.mjs";
import { archive, base, date, fit, headline } from "./tools.mjs";

// Centers and angles around the writing. On narrow screens the two sets of
// four prints occupy their own rows. The selected slot stays on the left.
const wide = [
  [15, 47, -8],
  [23, 18, 8],
  [34, 11, -7],
  [66, 12, 6],
  [77, 20, -9],
  [85, 49, 7],
  [75, 79, -8],
  [25, 74, 6],
];
const tall = [
  [16, 23, -7],
  [39, 20, 10],
  [62, 23, -8],
  [84, 19.8, 6],
  [85, 79, -10],
  [62, 76.5, 6],
  [39, 79.5, -8],
  [16, 76, 8],
];
const seats = (layout) =>
  layout
    .map(
      ([x, y, angle], i) =>
        `& .table [data-seat="${i}"] { left:${x}%;top:${y}%;rotate:${angle}deg }`
    )
    .join("\n");
const prints = smallPrints(
  (i, number, print) => `<button data-seat="${i}" data-pick="${i}" data-open>${print}</button>`
);

const book = `<svg width="1.15em" height="1em" viewBox="0 0 23 20" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true">
  <path d="M1 2c5 0 8 1 10.5 3C14 3 17 2 22 2v13c-5 0-8 1-10.5 3C9 16 6 15 1 15ZM11.5 5v13"/>
</svg>`;

export default {
  id: "a5",
  name: "Light table",
  description: "Pick a loose print to change the view. The others move around the post.",
  html: (post) => `<div class="cover table">
    <button class="name" data-character>Maksym Nebela</button>
    <div class="table-prints" data-swipe role="group" aria-label="Choose a landscape">${prints}</div>
    ${headline(post)}
    <div class="edition">
      <span class="byline">Latest · ${date(post)}</span>
      ${archive("", book)}
    </div>
    <a class="open" href="#photos">
      <span>Photos</span>
      <span class="count"><span data-number>01</span> / 08</span>
      <span class="station" data-place-name aria-live="polite">Ireland</span>
    </a>
    <nav><a href="#about">About</a>${theme}</nav>
  </div>`,
  js:
    fit +
    `
    const prints = [...writing.querySelectorAll("[data-seat]")];
    const layout = selected => {
      for (const [i,print] of prints.entries()) {
        print.dataset.seat = (i - selected + prints.length) % prints.length;
      }
    };
    layout(Number(writing.style.getPropertyValue("--index")) || 0);
    // Pass the photographs through adjacent seats, keeping the title clear.
    // A long hop on a phone settles the prints in place instead.
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    const travel = [];
    writing.addEventListener("photochange", event => {
      for (const motion of travel.splice(0)) motion.cancel();
      const next = event.detail.index;
      const delta = Number(prints[next].dataset.seat);
      const steps = delta > prints.length / 2 ? delta - prints.length : delta;
      const oldSeats = prints.map(print => Number(print.dataset.seat));
      const narrow = cover.clientWidth / cover.clientHeight <= 1.65;
      const still = calm.matches || writing.closest(".paused") || !steps;
      const points = [];
      if (!still && !narrow) {
        for (const [i,print] of prints.entries()) {
          const style = getComputedStyle(print);
          points[oldSeats[i]] = {left:style.left,top:style.top,rotate:style.rotate};
        }
      }
      layout(next);
      if (still) return;
      for (const [i, print] of prints.entries()) {
        const path = narrow ? [{scale:".9"},{scale:"1"}] :
          Array.from({length:Math.abs(steps)+1},(_,j) =>
            points[(oldSeats[i] - j * Math.sign(steps) + prints.length) % prints.length]);
        travel.push(print.animate(path,{duration:narrow?180:200+60*Math.abs(steps),easing:"cubic-bezier(.15,.72,.24,1)"}));
      }
    }, {signal});
    signal.addEventListener("abort",()=>travel.forEach(a=>a.cancel()),{once:true});
  `,
  css:
    base +
    `
    & .table {
      --shape:20;
      --headline-size:min(6.08cqw,15.95cqh,99px);
      --leading:1.01;
      --tracking:-.047em;
      --print-size:clamp(41px,min(5.2cqw,12.8cqh),76px);
      width:min(100%,1600px);
      margin:auto;
      display:grid;
      grid-template-areas:"name" "title" "edition";
      grid-template-rows:24% 51% 25%;
      grid-template-columns:52%;
      justify-content:center;
      padding:3cqh 0 6cqh;
      text-align:center;
    }
    & .table .name {
      grid-area:name;
      place-self:center;
      font:400 min(3.13cqw,7.4cqh,49px)/1 var(--pixel);
      letter-spacing:-.054em;
      font-variation-settings:"ELSH" 40;
      white-space:nowrap;
      color:var(--fresh);
    }
    & .table .name:hover { color:var(--text);font-variation-settings:"ELSH" 1; }
    & .table .type-bed { grid-area:title; }
    & .table .edition {
      grid-area:edition;
      display:flex;gap:min(2.6cqw,40px);
      align-items:center;
      justify-content:center;
      font:400 var(--tiny)/1 GMono, monospace;
      color:var(--dull);
    }
    & .table .byline { white-space:nowrap; }
    & .table .archive {
      color:var(--text);
      font:400 min(2.07cqw,5.75cqh,33px)/1 var(--pixel);
      letter-spacing:-.044em;
      padding-block:.45em;
    }
    & .table .archive:hover { color:var(--fresh) }
    & .table .archive svg { color:var(--fresh); }
    & .table :is(.open,nav) {
      position:absolute;
      bottom:6cqh;
      display:flex;
      align-items:center;
      height:clamp(34px,4cqw,46px);
      font:480 var(--small)/1.1 GSans,sans-serif;
    }
    & .table nav { width:max-content;right:5.8%;gap:1.4cqw; }
    & .table nav a { padding-block:.6em; }
    & .table .open { left:6.4%;gap:.65em;white-space:nowrap }
    & .table .count {font:400 var(--tiny)/1 GMono,monospace;letter-spacing:-.06em; color:var(--dull)}
    & .table .open [data-number] {color:var(--fresh)}
    & .table .station {
      position:absolute;bottom:calc(44cqh - var(--print-size) * .32 - 24px);
      left:calc(min(8.6cqw,137.6px));translate:-50% 0;
      font:400 clamp(14px,1.35cqw,22px)/1 var(--pixel);
      letter-spacing:-.025em;color:var(--fresh);
    }
    & .table .table-prints {
      position:absolute;
      inset:0;
      pointer-events:none;
    }
    & .table .table-prints button {
      position:absolute;
      translate:-50% -50%;
      pointer-events:auto;
      display:grid;
      place-items:center;
      width:var(--print-size);
      min-width:36px;
      min-height:36px;
      padding:3px;
      transition:scale .22s var(--ease);
    }
    & .table .table-prints .miniature {
      width:100%;
      aspect-ratio:48/28;
      box-shadow:0 0 0 2px var(--sheet),0 3px 4px #0f271629,0 6px 12px #11251912;
      transition:rotate .24s var(--ease),scale .24s var(--ease);
    }
    & .table .table-prints .miniature img { opacity:.9;filter:saturate(.8) }
    & .table .table-prints button[aria-pressed=true] {
      z-index:1;
      cursor:zoom-in;
    }
    & .table .table-prints button[aria-pressed=true] .miniature {
      scale:1.12;
      box-shadow:0 0 0 2px var(--sheet),0 0 0 3px var(--fresh),0 5px 8px #1125191c;
    }
    & .table .table-prints button:is(:hover,:focus-visible) {
      z-index:2;
      scale:1.07;
    }
    & .table .table-prints button:is(:hover,:focus-visible) .miniature {rotate:4deg}
    & .table .table-prints button:is(:hover,:focus-visible) img {filter:none;opacity:1}
    ${seats(wide)}
    @container (min-width:740px) and (aspect-ratio>1.65) {
      & .table:is([data-view="evening"],[data-view="steam"]) .open { translate:14cqw 0; }
      & .table:is([data-view="evening"],[data-view="steam"]) .station {translate:calc(-50% - 14cqw) 0}
    }
    @container (max-width:890px) and (aspect-ratio > 1.65) {
      & .table .edition { font-size:clamp(10px,1.42cqw,13px);gap:1.8cqw; }
      & .table .archive { font-size:max(15px,2.1cqw) }
      & .table .open { font-size:13px }
      & .table nav { right:5%;gap:1.2cqw }
      & .table .count { display:none }
      & .table .station {font-size:13px}
    }
    @container (aspect-ratio <= 1.65) {
      & .table {
        grid-template-areas:"name" "." "title" "edition" "." ".";
        grid-template-rows:12% 20% 28% 10% 18% 12%;
        grid-template-columns:89%;
        padding:2cqh 0 1.5cqh;
        --print-size:clamp(39px,min(14cqw,11.5cqh),68px);
        --headline-size:min(10.3cqw,9.3cqh);
        --shape:1;
      }
      & .table .name { font-size:min(6.8cqw,7.5cqh) }
      & .table .edition { gap:4cqw; font-size:clamp(10px,2.95cqw,16px) }
      & .table .archive { font-size:min(5.2cqw,5.25cqh);padding-block:.22em;min-height:26px }
      & .table :is(.open,nav) { bottom:2.4cqh;font-size:clamp(14px,3.8cqw,20px) }
      & .table .open { left:6%;gap:.75em }
      & .table .station { position:static; translate:0; font-size:1.04em }
      & .table .count { display:none }
      & .table nav { right:4%;gap:3cqw; }
      ${seats(tall)}
    }
    @container (max-height:340px) and (aspect-ratio>1.65) {
      & .table :is(.open,nav) { bottom:3.5cqh;height:30px }
      & .table .station {font-size:12px;bottom:calc(48cqh - 35px)}
      & .table [data-seat="1"] {left:20%}
      & .table [data-seat="4"] {left:80%}
      & .table .name {font-size:min(3.25cqw,7.5cqh)}
      & .table {--print-size:clamp(30px,min(6cqw,14cqh),42px)}
      & .table .table-prints button {min-width:30px;min-height:28px}
    }
  `,
};
