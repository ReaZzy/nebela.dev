const $ = (s, x = document) => x.querySelector(s),
  $$ = (s, x = document) => [...x.querySelectorAll(s)];
const sheet = $("#space");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const animate = (el, frames, duration, easing = "cubic-bezier(.15,.83,.3,1)") => {
  if (!reduced.matches && !readContext().still && el.animate)
    return el.animate(frames, { duration, easing });
};
