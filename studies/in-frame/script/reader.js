const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
function draw(internalW, internalH) {
  const el = document.createElement("canvas");
  el.width = internalW;
  el.height = internalH;
  return el.getContext("2d", { willReadFrequently: true });
}
const $ = (s, x = document) => x.querySelector(s),
  $$ = (s, x = document) => [...x.querySelectorAll(s)];
const sheet = $("#space");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const animate = (el, frames, duration, easing = "cubic-bezier(.15,.83,.3,1)") => {
  if (!reduced.matches && !readContext().still && el.animate)
    return el.animate(frames, { duration, easing });
};
