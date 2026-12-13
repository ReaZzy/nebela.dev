import { attachZoom } from "./zoom";
const lightbox = document.querySelector<HTMLDialogElement>("#lightbox")!;
if (typeof lightbox.showModal === "function") attachZoom(lightbox, ".album .enlarge");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let pending: number | undefined;
let finishFade: (() => void) | undefined;

function crossfade(from: number) {
  const shot = shots[from];
  const layer = shot.querySelector<HTMLElement>(".enlarge")!;
  shot.dataset.outgoing = "";
  layer.inert = true;
  const animation = layer.animate([{ opacity: 1 }, { opacity: 0 }], {
    duration: 115,
    easing: "ease-out",
    fill: "forwards",
  });
  const finish = () => {
    if (finishFade !== finish) return;
    finishFade = undefined;
    delete shot.dataset.outgoing;
    layer.inert = false;
    animation.cancel();
  };
  finishFade = finish;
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

const images = shots.map((shot) => shot.querySelector("img")!);
const decoding = new Map<number, Promise<boolean>>();
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  ?.saveData;

function prepare(index: number, speculative = false) {
  const image = images[index];
  if (!speculative) image.fetchPriority = "high";
  const existing = decoding.get(index);
  if (existing) return existing;
  if (speculative) image.fetchPriority = "low";
  image.loading = "eager";
  const ready = image.decode().then(
    () => true,
    () => {
      decoding.delete(index);
      return image.naturalWidth > 0;
    }
  );
  decoding.set(index, ready);
  return ready;
}

function neighbors(index: number) {
  const total = shots.length;
  return [(index - 1 + total) % total, (index + 1) % total];
}

function pointPager(index: number) {
  const [before, after] = neighbors(index);
  previous.href = links[before].href;
  next.href = links[after].href;
}

function warmNeighbors(index: number) {
  if (saveData || shots.length < 2) return;
  const warm = () => {
    if (current !== index || pending !== undefined) return;
    for (const neighbor of neighbors(index)) void prepare(neighbor, true);
  };
  if (images[index].complete) warm();
  else images[index].addEventListener("load", warm, { once: true });
}

function show(scroll = false) {
  const selected = shots.findIndex((shot) => shot.id === location.hash.slice(1));
  // Skip links and other page anchors should keep the selected photograph.
  if (current >= 0 && location.hash && selected < 0) return;
  const index = Math.max(0, selected);
  if (pending === index) return;
  pending = undefined;
  // Advance from the requested frame even if the previous one is still decoding.
  pointPager(index);
  if (index === current) return;
  const image = images[index];

  function display() {
    // History navigation can supersede an in-flight decode.
    if (pending !== index) return;
    pending = undefined;
    finishFade?.();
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
    warmNeighbors(index);
    document.title = `${label} · ${seriesTitle}`;
    if (scroll && heading.getBoundingClientRect().bottom < 0) heading.scrollIntoView();
  }

  pending = index;
  if (current < 0) {
    image.loading = "eager";
    display();
  } else
    prepare(index).then((ready) => {
      if (pending !== index) return;
      if (ready) return display();
      // A failed request must not replace a good frame with a broken icon.
      pending = undefined;
      pointPager(current);
      history.replaceState(history.state, "", links[current].hash);
      count.textContent = "Retry";
    });
}
if (!saveData) {
  links.forEach((link, index) => {
    const warm = () => {
      if (index !== current) void prepare(index, true);
    };
    link.addEventListener("pointerenter", warm);
    link.addEventListener("focus", warm);
  });
}
for (const link of [...links, previous, next]) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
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
