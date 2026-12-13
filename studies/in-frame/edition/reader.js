// Progressive enhancement. The full article, stable anchors and downloads
// are already in the document before this code runs.
const root = document.getElementById("edition");
if (embedded) {
  // With scripts off the essay is the first readable document. With them on,
  // resolve this route before the browser reaches the large image assets.
  const route = location.hash.slice(1).split("/")[0];
  root.hidden = route !== "essay" && !root.contains(document.getElementById(route));
  if (root.hidden && !["about", "photos"].includes(route))
    document.getElementById("space").hidden = false;
}
document.dispatchEvent(new Event("readermount"));
const q = (sel, from = root) => from.querySelector(sel);
const all = (sel, from = root) => Array.from(from.querySelectorAll(sel));
const pageScroll = demo ? document.querySelector("#viewport") : document.scrollingElement;
const scrollBox = pageScroll;
const eventTarget = demo ? pageScroll : window;
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const active = () => !root.hidden;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const height = () => scrollBox.clientHeight;
const distance = () => Math.max(1, scrollBox.scrollHeight - height());
const fraction = () => clamp(scrollBox.scrollTop / distance());
function jumpTo(y) {
  scrollBox.scrollTo({ top: y, behavior: "instant" });
}
const cut = q(".cut");
let scene,
  paused = false;
const moving = () => !(motion.matches || paused);
const { walk, useScene } = createWalker(cut, moving);
function setLabel(el, text) {
  if (el.textContent === text) return;
  const previous = el.textContent;
  el.textContent = text;
  if (!previous || !moving() || !el.getClientRects().length) return;
  el.getAnimations()
    .filter((a) => a.id === "reader-label")
    .forEach((a) => a.cancel());
  el.animate([{ opacity: el === copy ? 0.62 : 0.87 }, { opacity: 1 }], {
    id: "reader-label",
    duration: 105,
    easing: "ease-out",
  });
}
const copy = q(".copy-md");
const manual = q(".manual");
const source = q("textarea", manual);
copy.hidden = false;
manual.hidden = true;
const copyLabel = copy.textContent;
let resetCopy;
async function copyMarkdown() {
  try {
    await navigator.clipboard.writeText(source.value);
    return true;
  } catch {
    // Local files and embedded readers may lack the async Clipboard API.
    let written = false;
    function write(event) {
      if (!event.clipboardData) return;
      event.clipboardData.setData("text/plain", source.value);
      event.preventDefault();
      written = true;
    }
    document.addEventListener("copy", write);
    try {
      return document.execCommand("copy") && written;
    } catch {
      return false;
    } finally {
      document.removeEventListener("copy", write);
    }
  }
}
copy.addEventListener("click", async () => {
  const copied = await copyMarkdown();
  clearTimeout(resetCopy);
  setLabel(copy, copied ? "Copied" : "Copy manually");
  manual.hidden = copied;
  manual.open = !copied;
  if (!copied) {
    source.focus();
    source.select();
  }
  copy.toggleAttribute("data-copied", copied);
  resetCopy = setTimeout(() => {
    setLabel(copy, copyLabel);
    copy.removeAttribute("data-copied");
  }, 1500);
});
const desktop = matchMedia("(min-width: 64rem)");
const outline = q(".outline");
const sidebar = q(".left");
const downloads = q(".downloads");
const trail = q(".mobile-trail");
const spread = q(".spread");
const variant = new URLSearchParams(location.search).get("trail");
if (["badge", "open", "ridge", "panorama", "glimpse", "clock", "split"].includes(variant))
  trail.dataset.trail = variant;
const sheet = q(".chapter-sheet");
const chapters = q("nav", outline);
const chapterPanel = q(".outline", sheet);
let arrival;
const sections = all(":scope > ol > li > a", chapters).map((link) => ({
  link,
  heading: document.getElementById(link.hash.slice(1)),
  details: link.nextElementSibling,
}));
function dismissChapters() {
  if (!sheet.open || sheet.hasAttribute("data-closing")) return;
  if (!moving()) return closeChapters();
  sheet.setAttribute("data-closing", "");
  const exit = sheet.getAnimations().find((animation) => animation.animationName === "sheet-out");
  if (!exit) return closeChapters();
  exit.finished
    .catch(() => {})
    .then(() => {
      if (sheet.hasAttribute("data-closing")) closeChapters();
    });
}
function closeChapters() {
  sheet.removeAttribute("data-closing");
  if (sheet.open) sheet.close();
  trail.setAttribute("aria-expanded", "false");
  if (chapters.parentElement === chapterPanel) outline.append(chapters);
  // Native dialog close first restores its invoker. Fragment navigation must
  // then leave the keyboard at the chosen heading, even after an animated exit.
  if (arrival) {
    arrival.focus({ preventScroll: true });
    arrival = null;
  }
}
sheet.addEventListener("close", () => {
  if (!sheet.open) closeChapters();
});
sheet.addEventListener("click", (event) => {
  if (event.target !== sheet) return;
  const box = sheet.getBoundingClientRect();
  if (
    event.clientX < box.left ||
    event.clientX > box.right ||
    event.clientY < box.top ||
    event.clientY > box.bottom
  )
    dismissChapters();
});
sheet.addEventListener("keydown", (event) => {
  if (event.key === "Escape") event.stopPropagation();
});
sheet.addEventListener("cancel", (event) => {
  event.preventDefault();
  dismissChapters();
});
q(".dismiss").onclick = dismissChapters;
chapters.addEventListener("click", (event) => {
  if (desktop.matches || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const anchor = event.target.closest("a");
  if (anchor) {
    if (sheet.open) {
      arrival = document.getElementById(anchor.hash.slice(1));
      dismissChapters();
    } else {
      // Finish the header reflow before the browser resolves the fragment.
      outline.setAttribute("data-jump", "");
      outline.open = false;
      requestAnimationFrame(() => outline.removeAttribute("data-jump"));
    }
  }
});
function layout() {
  closeChapters();
  outline.setAttribute("data-jump", "");
  outline.open = desktop.matches;
  requestAnimationFrame(() => outline.removeAttribute("data-jump"));
  if (desktop.matches) sidebar.append(downloads);
  else spread.append(downloads);
  trail.hidden = desktop.matches;
  if (desktop.matches) sidebar.insertBefore(cut, q(".readout"));
  else trail.prepend(cut);
}
layout();
desktop.addEventListener("change", layout);

// Slide along the miniature landscape to scrub. A tap opens the same chapter list.
let dragStart,
  dragBounds,
  dragged = false;
trail.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  trail.setPointerCapture(event.pointerId);
  dragStart = event.clientX;
  const print = cut.getBoundingClientRect();
  dragBounds =
    dragStart >= print.left && dragStart <= print.right ? print : trail.getBoundingClientRect();
  dragged = false;
};
trail.onpointermove = trail.onpointerup = (event) => {
  if (!trail.hasPointerCapture(event.pointerId)) return;
  if (!dragged && Math.abs(event.clientX - dragStart) < 5) return;
  dragged = true;
  jumpTo(distance() * clamp((event.clientX - dragBounds.left) / dragBounds.width));
};
trail.onclick = (event) => {
  if (dragged && event.detail) return;
  if (sheet.open) return;
  chapterPanel.append(chapters);
  sheet.showModal();
  trail.setAttribute("aria-expanded", "true");
};
trail.onkeydown = (event) => {
  const y = scrollBox.scrollTop;
  if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
  const top = trail.dataset.trail === "open" ? trail.offsetHeight : 0;
  const offset = ({ heading }) => heading.getBoundingClientRect().top - top + y - 24;
  const targets = {
    Home: 0,
    End: distance(),
    ArrowUp: sections.map(offset).findLast((v) => v < y - 2) ?? 0,
    ArrowDown: sections.map(offset).find((v) => v > y + 2) ?? distance(),
  };
  targets.ArrowLeft = targets.ArrowUp;
  targets.ArrowRight = targets.ArrowDown;
  if (Object.hasOwn(targets, event.key)) {
    event.preventDefault();
    jumpTo(targets[event.key]);
  }
};
const position = q(".position");
let current;
function update() {
  if (!active() || !scene) return;
  const progress = fraction();
  const top = trail.dataset.trail === "open" ? trail.offsetHeight : 0;
  const chapter =
    progress >= 0.9999
      ? sections.at(-1)
      : sections.findLast(
          ({ heading }) => heading.getBoundingClientRect().top <= top + height() * 0.22
        ) || sections[0];
  if (current !== chapter) {
    current?.link.removeAttribute("aria-current");
    if (current?.details && !current.details.contains(document.activeElement))
      current.details.open = false;
    if (chapter.details) chapter.details.open = true;
    chapter.link.setAttribute("aria-current", "location");
    current = chapter;
    if (desktop.matches && outline.open && !outline.contains(document.activeElement)) {
      // Only scroll the chapter list, never the article, to reveal the active link.
      const bounds = outline.getBoundingClientRect();
      const link = chapter.link.getBoundingClientRect();
      if (link.top < bounds.top)
        outline.scrollBy({ top: link.top - bounds.top, behavior: moving() ? "smooth" : "instant" });
      else if (link.bottom > bounds.bottom)
        outline.scrollBy({
          top: link.bottom - bounds.bottom,
          behavior: moving() ? "smooth" : "instant",
        });
    }
  }
  const percent = (distance() - scrollBox.scrollTop < 1 ? 100 : Math.floor(progress * 100)) + "%";
  setLabel(position, percent);
  walk(progress);
  if (!desktop.matches) {
    const label = q(".trail-label", trail);
    const left = Math.ceil(Number(trail.dataset.minutes) * (1 - progress));
    const time = left ? left + " min left" : "Done";
    const text = { clock: time, split: percent + " · " + time }[trail.dataset.trail] || percent;
    const name = "Open chapters, " + percent + " read" + (text === percent ? "" : ", " + time);
    if (trail.getAttribute("aria-label") !== name) trail.setAttribute("aria-label", name);
    setLabel(label, text);
  }
}
function setPaused(still) {
  paused = still;
  root.toggleAttribute("data-still", still);
}
function enter({ index = 0, still = false, hash = "", focus = false } = {}) {
  root.hidden = false;
  setPaused(still);
  scene = routes[index] || routes[0];
  useScene(scene);
  cut.hidden = false;
  const target = document.getElementById(hash);
  if (target && root.contains(target)) {
    target.scrollIntoView();
    target.focus({ preventScroll: true });
  } else {
    jumpTo(0);
    if (focus) q("#essay-heading").focus({ preventScroll: true });
  }
  update();
}
function exit() {
  closeChapters();
  root.hidden = true;
}
new ResizeObserver(update).observe(spread);
eventTarget.addEventListener("scroll", update, { passive: true });
eventTarget.addEventListener("resize", update);
new ResizeObserver(update).observe(root);
if (embedded)
  window.nebelaArticle = { enter, exit, setPaused, scrollTop: () => scrollBox.scrollTop };
if (active()) {
  scene = routes[0];
  useScene(scene);
  cut.hidden = false;
  update();
}
