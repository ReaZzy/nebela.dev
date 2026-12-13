import { attachZoom } from "./zoom";
const lightbox = document.querySelector<HTMLDialogElement>("#lightbox")!;
if (typeof lightbox.showModal === "function") attachZoom(lightbox, ".album .enlarge");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let pending: number | undefined;
let fade: Animation | undefined;

function crossfade(from: number) {
  const shot = shots[from];
  const layer = shot.querySelector<HTMLElement>(".enlarge")!;
  shot.dataset.outgoing = "";
  layer.inert = true;
  const animation = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 200,
    easing: "ease-in-out",
    fill: "forwards",
  });
  fade = animation;
  const finish = () => {
    delete shot.dataset.outgoing;
    layer.inert = false;
    animation.cancel();
    if (fade === animation) fade = undefined;
  };
  animation.finished.then(finish, finish);
  count.animate([{ opacity: 0.6 }, { opacity: 1 }], 140);
}

// All frames and their fragment links are present before this single-frame enhancement.
const shots = [...document.querySelectorAll<HTMLElement>(".album figure")];
const links = [...document.querySelectorAll<HTMLAnchorElement>(".photo-index a")];
const pager = document.querySelector<HTMLElement>(".pager")!;
const count = pager.querySelector("span")!;
const [previous, next] = pager.querySelectorAll("a");
const heading = document.querySelector<HTMLElement>(".photo-head")!;
const seriesTitle = document.title;
let current = -1;

function show(scroll = false) {
  const selected = shots.findIndex((shot) => shot.id === location.hash.slice(1));
  // Skip links and other page anchors should keep the selected photograph.
  if (current >= 0 && location.hash && selected < 0) return;
  const index = Math.max(0, selected);
  if (pending === index) return;
  pending = undefined;
  if (index === current) return;
  const image = shots[index].querySelector("img")!;
  image.loading = "eager";

  function display() {
    // History navigation can supersede an in-flight decode.
    if (pending !== index) return;
    pending = undefined;
    fade?.cancel();
    if (current >= 0 && !reduced.matches) crossfade(current);
    if (current >= 0) delete image.dataset.developing;
    current = index;
    shots.forEach((shot, i) => {
      shot.hidden = i !== index;
      if (i === index) links[i].setAttribute("aria-current", "location");
      else links[i].removeAttribute("aria-current");
    });
    const label = shots[index].querySelector("strong")!.textContent;
    const total = shots.length;
    count.textContent = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
    count.setAttribute("aria-label", `${label}, photograph ${index + 1} of ${total}`);
    previous.href = links[(index - 1 + total) % total].href;
    next.href = links[(index + 1) % total].href;
    document.title = `${label} · ${seriesTitle}`;
    if (scroll && heading.getBoundingClientRect().bottom < 0) heading.scrollIntoView();
  }

  pending = index;
  if (current < 0 || reduced.matches) display();
  else
    image.decode().then(display, () => {
      if (pending !== index) return;
      if (image.naturalWidth) return display();
      // A failed request must not replace a good frame with a broken icon.
      pending = undefined;
      history.replaceState(history.state, "", links[current].hash);
      count.textContent = "Retry";
    });
}
for (const link of [...links, previous, next]) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (fade || pending !== undefined) return;
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    show(true);
  });
}
document.addEventListener("keydown", (event) => {
  if (
    lightbox.open ||
    event.defaultPrevented ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey ||
    event.isComposing
  )
    return;
  if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
    event.preventDefault();
    (event.key === "ArrowRight" ? next : previous).click();
  }
});
window.addEventListener("hashchange", () => show());
window.addEventListener("popstate", () => show());

pager.hidden = shots.length < 2;
show();
