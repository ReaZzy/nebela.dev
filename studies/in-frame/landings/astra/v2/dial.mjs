import { theme, arrow } from "../../kit.mjs";
import { archive, base, date, fit, frames, headline, photo } from "./tools.mjs";

// The index marks sit outside the glass so moving the pointer across the
// photograph never covers another target. Each eighth of a turn is one photo.
const stops = frames(
  (i, scene, number) =>
    `<button data-pick="${i}" style="--angle:${i * 45}deg" aria-label="${number} · ${scene.name}">${number}</button>`
);
const ticks = Array.from(
  { length: 64 },
  (_, i) =>
    `<path transform="rotate(${i * 5.625})" d="M0 -381v-${i % 8 ? (i % 4 ? 12 : 21) : 29}"/>`
).join("");
const dial = `<div class="lens" role="group" aria-label="Choose a photograph">
  <svg class="scale" viewBox="-500 -500 1000 1000" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.7">
    ${ticks}
  </svg>
  <div class="needle" aria-hidden="true"></div>
  ${stops}
  <a class="glass" href="#photos" aria-labelledby="dialCaption" data-swipe>
    ${photo(0)}
    <span class="caption" id="dialCaption"><span data-place-name></span> <span class="invitation">Photos ${arrow}</span></span>
  </a>
</div>`;

export default {
  id: "a2",
  name: "Aperture",
  references: true,
  description: "Turn the numbered dial or swipe across the lens to change the view.",
  html: (post) => `<div class="cover aperture">
    <button class="name" data-character>Maksym Nebela</button>
    ${dial}
    <div class="edition"><span>Latest post</span>${date(post)}</div>
    ${headline(post)}
    <nav>${archive(arrow)}<a href="#about">About</a>${theme}</nav>
  </div>`,
  js:
    fit +
    `
    // Cross midnight by the short path rather than winding the dial backwards.
    let stop = Number(writing.style.getPropertyValue("--index")) || 0;
    const ring = writing.querySelector(".needle");
    writing.addEventListener("photochange", e => {
      stop += (e.detail.index - stop % 8 + 20) % 8 - 4;
      ring.style.setProperty("--turn", stop);
    }, { signal });

    // The numbered stops are buttons. Dragging along the rim uses the same
    // controls, leaving swipes across the glass to the common gallery.
    const dial = writing.querySelector(".lens");
    const ticks = [...dial.querySelectorAll("[data-pick]")];
    let drag;
    dial.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0 || e.target.closest(".glass")) return;
      const rect = dial.getBoundingClientRect();
      const cx = rect.x + rect.width * .5, cy = rect.y + rect.height * .5;
      if (Math.hypot(e.clientX - cx, e.clientY - cy) > rect.width * .56) return;
      drag = {id:e.pointerId, cx, cy, x:e.clientX, y:e.clientY, last:-1};
    }, {signal});
    dial.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId || !e.buttons) return;
      if (Math.hypot(e.clientX-drag.x, e.clientY-drag.y)<5 && drag.last<0) return;
      if (!dial.hasPointerCapture(e.pointerId)) dial.setPointerCapture(e.pointerId);
      const angle = Math.atan2(e.clientX - drag.cx, drag.cy - e.clientY);
      const next = (Math.round(angle * 4 / Math.PI) + 8) % 8;
      if (drag.last === next) return;
      drag.last = next;
      ticks[next].click();
    }, {signal});
    for (const event of ["pointerup", "pointercancel", "lostpointercapture"]) {
      dial.addEventListener(event, () => { drag = undefined }, {signal});
    }
  `,
  css:
    base +
    `
    & .aperture {
      --diameter:min(38.5cqw,91cqh);
      --display:var(--michel);
      --headline-size:min(7.5cqw,21cqh);
      --leading:.94;
      --tracking:-.047em;
      display:grid;
      grid-template-columns:4cqw var(--diameter) minmax(0,1fr);
      grid-template-rows:16% minmax(0,1fr) 16%;
      grid-template-areas:"name dial date" "name dial title" "name dial nav";
      padding:3cqh 5.6cqw 2cqh 3.65cqw;
      column-gap:3.25cqw;
    }
    & .aperture .name {
      grid-area:name;
      place-self:center;
      white-space:nowrap;
      writing-mode:vertical-rl;
      rotate:180deg;
      font:400 min(4.35cqw,12.55cqh)/1 var(--pixel);
      letter-spacing:-.053em;
      font-variation-settings:"ELSH" 1;
    }
    & .aperture .lens {
      grid-area:dial;touch-action:pinch-zoom;user-select:none;
      place-self:center;
      width:var(--diameter);
      aspect-ratio:1;
      position:relative;
    }
    & .aperture .scale { width:100%;height:100%;display:block;opacity:.72 }
    & .aperture .needle {
      inset:0;position:absolute;
      rotate:calc(var(--turn,var(--index)) * 45deg);
      transition:rotate .44s var(--ease);
      pointer-events:none;
    }
    & .aperture .needle::after {
      content:""; position:absolute; left:48.2%;top:9%;
      width:3.6%;height:3.55%;
      background:var(--fresh);
      clip-path:polygon(0 0,100% 0,50% 100%);
    }
    & .aperture .lens button {
      --radius:calc(var(--diameter) * .454);
      position:absolute;z-index:1;
      top:calc(50% - var(--radius) * cos(var(--angle)));
      left:calc(50% + var(--radius) * sin(var(--angle)));
      translate:-50% -50%;
      width:max(29px,15%); height:max(29px,12%);
      font:400 calc(var(--diameter) * .061) / 1 var(--pixel);
      font-variant-numeric:tabular-nums;
      text-align:center;
      letter-spacing:-.068em;
      color:var(--dull);
    }
    & .aperture .lens button[aria-pressed=true],
    & .aperture .lens button:is(:hover,:focus-visible) {
      color:var(--fresh);
      transform:scale(1.13);
    }
    & .aperture .glass {
      position:absolute;
      inset:13.6%;
      display:block;
      border-radius:50%;
      overflow:hidden;
      background:var(--text);
    }
    & .aperture .glass img { transition:scale .78s var(--ease); }
    & .aperture .glass:hover img { scale:1.07 }
    & .aperture .glass::after {
      content:""; position:absolute;inset:30% 0 0;
      background:linear-gradient(transparent,#081c18b3);
    }
    & .aperture .caption {
      position:absolute; inset:auto 0 13%;
      display:grid; justify-items:center; gap:.3em;
      z-index:1;
      color:white;
      text-shadow:0 1px 5px #0f201f69;
      font:400 calc(var(--diameter) * .063)/1.08 var(--pixel);
      letter-spacing:-.04em;
    }
    & .aperture .invitation {
      display:inline-flex; align-items:center;
      gap:.4em;
      font:500 max(11px,calc(var(--diameter) * .03))/1.25 GSans,sans-serif;
      letter-spacing:-.02em;
    }
    & .aperture .invitation svg { rotate:-45deg }
    & .aperture .edition {
      grid-area:date;
      align-self:center;
      display:flex;align-items:baseline;gap:1.4em;
      font:400 var(--tiny)/1 GMono,monospace;
      color:var(--dull);
    }
    & .aperture .edition span {
      font:400 min(2.1cqw,6cqh)/1 var(--pixel);
      letter-spacing:-.045em;
      color:var(--fresh);
    }
    & .aperture .type-bed { grid-area:title; }
    & .aperture .type-bed h1 { font-style:italic }
    & .aperture nav {
      grid-area:nav;
      display:flex;
      align-items:center;
      gap:1.65cqw;
      font:480 var(--small)/1.1 GSans,sans-serif;
    }
    & .aperture nav a { padding-block:.45em }
    & .aperture .archive {
      font:400 min(2.35cqw,6.65cqh)/1.05 var(--pixel);
      letter-spacing:-.05em;
      margin-right:auto;
    }
    & .aperture .archive svg { color:var(--fresh) }
    @container (aspect-ratio <= 1.48) {
      & .aperture {
        padding:2cqh 6cqw 1cqh 6cqw;
        grid-template-columns:1fr var(--diameter);
        grid-template-rows:35% 13% minmax(0,1fr) 12%;
        grid-template-areas:"name dial" "date dial" "title title" "nav nav";
        row-gap:1.5%;
        column-gap:3cqw;
        --diameter:min(52cqw,47cqh);
        --headline-size:min(11.9cqw,10.8cqh);
      }
      & .aperture .name {
        rotate:0deg;writing-mode:horizontal-tb;
        place-self:center start;white-space:normal;
        font-size:min(9.6cqw,13cqh);line-height:.98;
        overflow-wrap:normal;
      }
      & .aperture .edition { display:grid; gap:.3em; align-self:start; font-size:clamp(11px,3cqw,16px) }
      & .aperture .edition span { font-size:clamp(17px,5.25cqw,5.2cqh) }
      & .aperture nav { font-size:clamp(14px,4cqw,22px);gap:4cqw }
      & .aperture .archive { font-size:min(6.6cqw,6cqh) }
      & .aperture .lens button { font-size:max(12px,calc(var(--diameter) * .068)); }
      & .aperture .caption { font-size:max(13px,calc(var(--diameter) * .08)) }
    }
    @container (aspect-ratio <= .81) {
      & .aperture { --diameter:min(52.5cqw,45cqh); }
      & .aperture .name { font-size:9.6cqw }
    }
  `,
};
