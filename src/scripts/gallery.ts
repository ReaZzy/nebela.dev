export {};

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
    current = index;
    // A hidden lazy image can have no request yet. Start the selected frame
    // immediately so its intrinsic dimensions and pixels are ready together.
    shots[index].querySelector("img")!.loading = "eager";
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
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    show(true);
  });
}
document.addEventListener("keydown", (event) => {
  if (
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
