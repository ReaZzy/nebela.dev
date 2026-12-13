import { places } from "../../../places.mjs";

export const frames = (render) =>
  places.map((scene, i) => render(i, scene, String(i + 1).padStart(2, "0"))).join("");
export const headline = (post) => `<div class="type-bed">
    <h1 id="writingTitle" tabindex="-1"><a class="headline" href="${post.href}">${post.title}</a></h1>
  </div>`;
export const date = (post) => `<time datetime="${post.date}">${post.prettyDate}</time>`;
export const archive = (after = "", before = "") =>
  `<a class="archive" href="blog.html" data-route="all-writing">${before}All writing${after}</a>`;
export const focusPoint = (scene) =>
  `${Math.round(scene.subject[0] / 20)}% ${Math.round(scene.subject[1] / 13.33)}%`;
export const photo = (i) => `<img data-photo="${i}" alt=""${!i ? " data-alt" : ""}>`;

export const base = `
  & .cover {
    width:100%;
    height:100%;
    position:relative;
    isolation:isolate;
    box-sizing:border-box;
    --pixel:"Geist Pixel",GMono,monospace;
    --michel:Michelangelus,GSans,sans-serif;
    --ease:cubic-bezier(.16,.76,.26,1);
    --tiny:clamp(11px, min(1.05cqw, 3.05cqh),16px);
    --small:clamp(14px, min(1.21cqw, 3.5cqh),21px);
    --crop:${focusPoint(places[0])};
  }
  & .cover * { box-sizing:border-box; min-width:0; min-height:0 }
  & .cover :is(a,button) {
    transition: color .18s ease, transform .28s var(--ease);
    -webkit-tap-highlight-color:transparent;
  }
  & .cover :is(a,button) svg { flex:none; }
  & .cover :is(a,button):focus-visible {
    outline:2px solid var(--fresh);outline-offset:3px;
  }
  & .cover button { border:0; background:none }
  & .cover [data-character] { min-height:28px; }
  & .cover img { width:100%;height:100%;object-position:var(--crop) }
  & .cover .type-bed { display:flex;flex-direction:column;justify-content:center; }
  & .cover .type-bed h1 {
    flex:none;
    font:400 var(--fitted,var(--headline-size)) / var(--leading,.99) var(--display,var(--pixel));
    font-variation-settings: "ELSH" var(--shape,1);
    letter-spacing:var(--tracking,-.055em);
    text-wrap:balance;
    overflow-wrap:anywhere;
    word-break:normal;
    width:100%;
  }
  & .cover .type-bed .headline { display:block; font:inherit;font-variation-settings:inherit;letter-spacing:inherit;text-wrap:inherit; }
  & .cover :is(a,button):is(:hover,:focus-visible) { color:var(--fresh) }
  & .cover a:is([href="#photos"],[href="#about"]) { white-space:nowrap; flex-shrink:0 }
  & .cover time { white-space:nowrap; }
  & .cover .theme-toggle { width:clamp(34px,4cqw,46px);height:clamp(34px,4cqw,46px) }
  & .cover .theme-toggle svg { width:clamp(18px,1.42cqw,24px); height:auto; }
  & .cover .theme-toggle:hover { transform:rotate(22deg) }
  & .cover .archive { display:inline-flex; align-items:center; white-space:nowrap; gap:.4em; }
  & .cover .archive svg { transition:translate .24s var(--ease); }
  & .cover .archive:hover svg { translate:.2em 0; }
  & .cover :is([data-character],[data-step]):active { transform:scale(.97) }

  /* Only the high ridges reach the outer text. Keep type legible there
     without repainting the shared sky or changing the ground geometry. */
  & .cover { --edge-shadow:drop-shadow(0 0 1.4px var(--sheet)) drop-shadow(0 0 4px var(--sheet)); }
  & .cover :is(.name,.archive,.issue,.open,.places button,nav,.type-bed) {
    transition:translate .44s var(--ease),color .18s ease,filter .26s ease;
  }
  & .cover:is([data-view="steam"],[data-view="cliff"],[data-view="glacier"]) :is(.archive,.places button),
  & .cover:is([data-view="steam"],[data-view="cliff"],[data-view="glacier"]):not(.steps) nav,
  & .cover:is([data-view="steam"],[data-view="cliff"],[data-view="glacier"]).aperture .type-bed,
  & .cover:is([data-view="evening"],[data-view="glacier"]) :is(.issue,.open),
  & .cover:is([data-view="evening"],[data-view="glacier"]).aperture .name {
    filter:var(--edge-shadow);
  }
  @container (aspect-ratio>1.65) {
    & :is(.phototype,.concertina) .archive,
    & .aperture nav { position:relative }
    & :is(.phototype,.concertina,.steps) .archive::before,
    & :is(.table,.aperture) nav::before {
      content:""; position:absolute; pointer-events:none; z-index:-1;
      inset:-.75em -1.15em; opacity:0;
      background:radial-gradient(ellipse, var(--sheet) 12%,transparent 73%);filter:blur(.5em);
      transition:opacity .3s ease;
    }
    & .aperture nav::before { left:auto;width:10em }
    & .cover:is([data-view="steam"],[data-view="cliff"],[data-view="glacier"]) :is(.archive,nav)::before {
      opacity:.5;
    }
  }
  @container (max-height:300px) {
    & .cover { --tiny:11px;--small:13px; }
    & .cover .theme-toggle { width:30px;height:30px }
  }
`;

// Resize the headline only when the new title outgrows its allotted print area.
// Observe the box so reader transitions, split views and browser zoom all refit.
export const fit = `
  const bed = writing.querySelector(".type-bed");
  const title = bed.querySelector("h1");
  const cover = writing.querySelector(".cover");
  const positions = ${JSON.stringify(places.map(focusPoint))};
  const crop = () => {
    const index = Number(writing.style.getPropertyValue("--index")) || 0;
    cover.style.setProperty("--crop",positions[index]);
    cover.dataset.view = ${JSON.stringify(places.map((p) => p.id))}[index];
  };
  crop();
  writing.addEventListener("photochange",crop,{signal});
  function resetTitle() {
    if (signal.aborted || !bed.clientWidth || !bed.clientHeight) return;
    title.style.removeProperty("--fitted");
    const available = bed.getBoundingClientRect();
    const fits = () => title.getBoundingClientRect().height <= available.height + .5 && title.scrollWidth <= bed.clientWidth + 1;
    if (fits()) return;
    let lo = 9, hi = parseFloat(getComputedStyle(title).fontSize);
    while (hi - lo > .4) {
      const px = (lo + hi) / 2;
      title.style.setProperty("--fitted", px + "px");
      if (fits()) lo = px;
      else hi = px;
    }
    title.style.setProperty("--fitted", lo + "px");
  }
  writing.addEventListener("titlechange",resetTitle,{signal});
  const observer = new ResizeObserver(resetTitle);
  observer.observe(bed);
  signal.addEventListener("abort", () => observer.disconnect(), { once:true });
  document.fonts.ready.then(resetTitle);
  resetTitle();
`;
