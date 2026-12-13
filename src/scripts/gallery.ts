import { attachZoom } from "./zoom";
const lightbox = document.querySelector<HTMLDialogElement>("#lightbox")!;
if (typeof lightbox.showModal === "function") attachZoom(lightbox, ".album .enlarge");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let pending: HTMLElement | undefined;
let fading = false;

function crossfade(from: number, to: number) {
  const image = shots[to].querySelector("img")!;
  if (!pending) {
    const old = shots[from].querySelector("img")!;
    const rect = old.getBoundingClientRect();
    const album = shots[from].parentElement!;
    const box = album.getBoundingClientRect();
    pending = old.cloneNode() as HTMLImageElement;
    pending.setAttribute("aria-hidden", "true");
    Object.assign(pending.style, {
      position: "absolute",
      pointerEvents: "none",
      top: rect.top - box.top + "px",
      left: rect.left - box.left + "px",
      width: rect.width + "px",
      height: rect.height + "px",
    });
    album.append(pending);
  }
  const ghost = pending;
  image.style.opacity = "0";
  const direction = to > from ? 1 : -1;
  const reveal = () => {
    image.style.opacity = "";
    if (current !== to || pending !== ghost) return;
    pending = undefined;
    const fade = ghost.animate([{ opacity: 1 }, { opacity: 0 }], 135);
    fading = true;
    fade.onfinish = () => {
      ghost.remove();
      fading = false;
    };
    image.animate(
      [
        { opacity: 0.5, translate: direction * 10 + "px 0" },
        { opacity: 1, translate: "0 0" },
      ],
      { duration: 160, easing: "cubic-bezier(.15,.83,.3,1)" }
    );
  };
  image.decode().then(reveal, reveal);
  count.animate(
    [
      { opacity: 0.42, translate: "0 3px" },
      { opacity: 1, translate: "0 0" },
    ],
    125
  );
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
  if (current !== index) {
    const from = current;
    // A hidden lazy image can have no request yet. Start the selected frame
    // immediately so its intrinsic dimensions and pixels are ready together.
    shots[index].querySelector("img")!.loading = "eager";
    if (from >= 0 && !reduced.matches) crossfade(from, index);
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
  }
  if (scroll && heading.getBoundingClientRect().bottom < 0) heading.scrollIntoView();
}
for (const link of [...links, previous, next]) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (pending || fading) return;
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
document.body.classList.add("enhanced");
pager.hidden = shots.length < 2;
show();
if (shots.some((shot) => location.hash === "#" + shot.id))
  requestAnimationFrame(() => window.scrollTo(0, 0));
