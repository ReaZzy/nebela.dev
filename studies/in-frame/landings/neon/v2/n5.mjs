import { theme, arrow } from "../../kit.mjs";
import { places } from "../../../places.mjs";

export const railFrames = places
  .map(
    ({ pos, id }, i) => `
  <button type="button" class="n5-row" data-pick="${i}" data-open>
    <span class="n5-no">${String(i + 1).padStart(2, "0")}</span>
    <img data-frame="${i}" data-original="${id}" alt="" style="object-position:50% ${pos}%">
  </button>`
  )
  .join("");

export const postBody = (post) => `<div class="n5-meta">
          <span>Latest</span>
          <time datetime="${post.date}">${post.prettyDate}</time>
          <span class="n5-min">${post.minutes} min read</span>
        </div>
        <h1 id="writingTitle" tabindex="-1"><a class="headline" href="${post.href}">${post.title}</a></h1>
        <p class="n5-excerpt">${post.excerpt}</p>`;

// The study and the side-by-side comparison share the same design. The
// native site uses real buttons for the current photo and both neighbours.
export const actionRow = (
  native = false
) => `<a class="n5-all" href="blog.html" data-route="all-writing">All writing ${arrow}</a>
        <div class="n5-place">
          ${native ? '<button id="shot" type="button" data-place-name aria-live="polite">Ireland</button>' : '<span data-place-name aria-live="polite">Ireland</span>'}
          <button type="button" ${native ? 'id="beforeShot" ' : ""}data-step="-1" aria-label="Previous landscape">${arrow}</button>
          <button type="button" ${native ? 'id="afterShot" ' : ""}data-step="1" aria-label="Next landscape">${arrow}</button>
        </div>`;

export default {
  id: "n5",
  name: "Viewfinder",
  description: "Choose a landscape from the film roll. Select it again to open the original photo.",
  references: false,
  html: (post) => `
    <div class="n5">
      <div class="n5-head">
        <button type="button" class="n5-brand" data-character>Maksym Nebela</button>
        <nav class="n5-nav" aria-label="Primary">
          <a href="#photos">Photos</a>
          <a href="#about">About</a>
          ${theme}
        </nav>
      </div>
      <section class="n5-body" aria-label="Latest writing">
        ${postBody(post)}
      </section>
      <div class="n5-roll" data-swipe="vertical" role="toolbar" aria-orientation="vertical" aria-label="Choose a landscape">
        ${railFrames}
      </div>
      <div class="n5-links">
        ${actionRow()}
      </div>
    </div>`,
  css: gridStyle(),
};

// The full page can grow to fit reader spacing. In the design comparison
// height queries refer to the bounded cover instead of the full viewport.
export function gridStyle(native = false) {
  return `
    & > .n5 {
      --unit:1cqh;
      --pixel:"Geist Pixel",GMono,monospace;
      --roll:clamp(44px,min(5.15cqw,calc(13 * var(--unit))),76px);
      --gutter:clamp(24px,3.35cqw,50px);
      box-sizing:border-box;
      width:min(73.5cqw,1290px);
      height:100%;
      padding-block:calc(6.5 * var(--unit)) calc(7 * var(--unit));
      margin-left:max(16.6cqw,50% - 615px);
      display:grid;
      grid-template-areas:"roll head" "roll body" "roll links";
      grid-template-columns:auto minmax(0,1fr);
      grid-template-rows:auto minmax(0,1fr) auto;
      column-gap:var(--gutter);
      align-items:stretch;
    }
    & .n5 :is(button,a) { transition:color .17s ease }
    & .n5 :is(button,a):is(:hover,:focus-visible) { color:var(--fresh) }
    & .n5-head, & .n5-links, & .n5-nav, & .n5-place, & .n5-brand, & .n5-all, & .n5-meta {
      display:flex;align-items:center;
    }
    & :is(.n5-head,.n5-links) { justify-content:space-between;gap:12px; }
    & .n5-head {
      grid-area:head;
      padding-block:calc(1.55 * var(--unit)) 0;
    }
    & .n5-brand {
      min-height:32px;white-space:nowrap;
      font:400 clamp(22px,2.15cqw,34px)/1 var(--pixel);
      letter-spacing:-.052em;
    }
    & .n5-nav {
      gap:clamp(12px,2cqw,32px);width:max-content;
      font:470 clamp(14px,1.22cqw,18px)/1 GSans,sans-serif;
    }
    & .n5-nav a { padding-block:11px }
    & .n5-nav .theme-toggle { width:32px;height:32px; }
    & .n5-body {
      grid-area:body;
      min-height:0;
      display:flex;
      flex-direction:column;
      justify-content:center;
      gap:clamp(10px,calc(2.9 * var(--unit)),23px);
      padding-block:calc(1.6 * var(--unit));
    }
    & .n5-body > * { flex:none }
    & .n5-meta {
      gap:1.25em; color:var(--dull); white-space:nowrap;
      font:450 clamp(12px,1.04cqw,15px)/1.2 GMono,monospace;letter-spacing:-.02em;
    }
    & .n5-meta span:first-child {
      font:400 1.12em/1 var(--pixel);letter-spacing:.04em;
      text-transform:uppercase;color:var(--fresh);
    }
    & #writingTitle {
      font:400 min(6.1cqw,calc(15.2 * var(--unit)),105px)/1.025 var(--pixel);
      font-variation-settings:"ELSH" 40;
      letter-spacing:-.043em;
      text-wrap:balance;
      -webkit-text-stroke:.004em;
    }
    & #writingTitle .headline {
      display:block;width:fit-content;
      transition:color .17s, font-variation-settings .18s;
    }
    & #writingTitle .headline:is(:hover,:focus-visible) {font-variation-settings:"ELSH" 1}
    & .n5-excerpt {
      max-width:57ch;
      color:var(--dull);
      font:420 clamp(14px,min(1.33cqw,calc(3.6 * var(--unit))),19px)/1.42 GSans,Arial,sans-serif;
      letter-spacing:-.018em;
      text-wrap:balance;
      display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;
    }
    & .n5-links {grid-area:links;padding-bottom:calc(1.55 * var(--unit))}
    & .n5-all {
      gap:.6em;min-height:38px;white-space:nowrap;
      font:400 clamp(18px,1.86cqw,29px)/1 var(--pixel);
      letter-spacing:-.038em;
    }
    & .n5-all svg { color:var(--fresh);rotate:-45deg;transition:translate .18s }
    & .n5-all:hover svg { translate:2px -2px }
    & .n5-place {
      font:400 clamp(15px,1.35cqw,22px)/1 var(--pixel);
      color:var(--fresh);gap:3px;white-space:nowrap;letter-spacing:-.03em;
    }
    & .n5-place [data-place-name] { margin-right:.6em }
    & .n5-place button {
      width:36px;height:36px;display:grid;place-items:center;
      color:var(--text);font-size:20px;
    }
    & .n5-place [data-step="-1"] svg { rotate:180deg }
    & .n5-roll {
      position:relative;
      grid-area:roll;
      display:grid;
      grid-template-rows:repeat(${places.length},minmax(0,1fr));
      align-self:center;
      height:100%;
      max-height:calc(${places.length} * max(44px,var(--roll) * .68));
      min-height:0;
    }
    & .n5-roll, & .n5-roll button {touch-action:pan-x pinch-zoom}
    & .n5-row {
      display:grid;
      grid-template-columns:1.2em var(--roll);
      gap:clamp(7px,.84cqw,12px);align-items:center;
      color:var(--dull);
      font:400 clamp(12px,1.12cqw,17px)/1 var(--pixel);
      font-variation-settings:"ELSH" 1;
    }
    & .n5-row .n5-no {white-space:nowrap;justify-self:end;transition:scale .22s ease}
    & .n5-row img {
      width:100%;
      height:min(85%,calc(var(--roll) * .667));
      justify-self:center;
      scale:.74;
      opacity:.74;
      filter:saturate(.6);
      transition:scale .24s cubic-bezier(.18,.75,.22,1),filter .2s,opacity .2s;
    }
    & .n5-row:is(:hover,:focus-visible) img {scale:.88;opacity:1;filter:none}
    & .n5 .n5-row[aria-pressed=true] {color:var(--text);cursor:zoom-in}
    & .n5-row[aria-pressed=true] img {scale:1;opacity:1;filter:none}
    & .n5-row[aria-pressed=true] .n5-no {
      scale:1.12;
      -webkit-text-stroke:.025em;
    }
    @container (max-width:970px) {
      & > .n5 { --gutter:3.4cqw; }
      & .n5-meta {gap:.92em}
      & .n5-excerpt {-webkit-line-clamp:3}
    }
    @container (max-width:759px) {
      & > .n5 {
        width:90%;margin:auto; padding-block:calc(6 * var(--unit)) calc(5 * var(--unit));
        --roll:clamp(34px,10.6cqw,52px);
        --gutter:4.7cqw;
        grid-template-areas:"head head" "roll body" "roll links";
        row-gap:calc(3.2 * var(--unit));
      }
      & .n5-head {padding:0 0 calc(2 * var(--unit))}
      & .n5-brand {font-size:clamp(17px,5.25cqw,25px)}
      & .n5-nav {font-size:clamp(12px,3.45cqw,16px);gap:3.1cqw}
      & .n5-nav .theme-toggle {width:28px;height:32px}
      & .n5-nav svg {width:18px}
      & #writingTitle {font-size:min(9.8cqw,calc(10 * var(--unit)))}
      & .n5-meta {font-size:clamp(10px,2.76cqw,13px)}
      & .n5-excerpt {font-size:clamp(13px,3.5cqw,17px);-webkit-line-clamp:3;}
      & .n5-links {flex-flow:row wrap;gap:6px;padding:calc(2 * var(--unit)) 0 0}
      & .n5-all {font-size:clamp(18px,5cqw,25px);min-height:32px}
      & .n5-row {font-size:11px;gap:5px}
    }
    @container (max-width:579px) {
      & .n5-place {width:100%;font-size:16px}
      & .n5-place [data-place-name] {margin-right:auto}
      & .n5-meta .n5-min {display:none}
    }
    @container (max-height:${native ? 620 : 410}px) {
      & > .n5 {padding-block:calc(3.5 * var(--unit));row-gap:calc(1.6 * var(--unit))}
      & .n5-body {gap:calc(2.5 * var(--unit))}
      & .n5-excerpt {display:none}
      & .n5-links {gap:0;padding:calc(1 * var(--unit)) 0 0}
      & .n5-head {padding:0 0 calc(1 * var(--unit))}
      & .n5-place button {width:32px;height:30px}
    }
    @container (max-height:${native ? 490 : 340}px) and (min-width:460px) {
      & > .n5 {
        width:77%;margin-left:17.3%;--roll:clamp(24px,calc(8 * var(--unit)),36px);
        --gutter:3.4cqw;
        grid-template-areas:"roll head" "roll body" "roll links";
      }
      & .n5-row {font-size:10px;gap:5px}
      & .n5-brand {font-size:18px}
      & .n5-nav {font-size:12px;gap:12px}
      & .n5-nav a {padding-block:7px}
      & .n5-head {padding:0}
      & .n5-meta {font-size:10px}
      & .n5-all, & .n5-place {font-size:15px;min-height:28px;width:auto}
      & .n5-place [data-place-name] {margin-right:5px}
      & #writingTitle {font-size:min(5.4cqw,calc(14 * var(--unit)))}
    }
    @container (max-width:359px) {
      & .n5-nav {gap:7px}
      & .n5-brand {font-size:16px}
    }
  `;
}
