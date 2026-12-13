// Progressive enhancement. The full article, stable anchors and downloads
// are already in the document before this code runs.
const root = document.getElementById("edition");
const q = (sel, from = root) => from.querySelector(sel);
const all = (sel, from = root) => Array.from(from.querySelectorAll(sel));
const pageScroll = demo ? document.querySelector("#viewport") : document.scrollingElement;
let scrollBox = pageScroll;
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
  el.animate([{ opacity: el === copy ? 0.62 : 0.87 }, { opacity: 1 }], {
    duration: 105,
    easing: "ease-out",
  });
}
typography.typeset(q(".prose"));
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
  setLabel(copy, copied ? "Copied" : "Copy failed");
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
const sections = all("nav > ol > li > a").map((link) => ({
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
  if (outline.parentElement === sheet) {
    sidebar.insertBefore(outline, sidebar.querySelector(".cut,.readout"));
    outline.open = false;
  }
}
sheet.addEventListener("close", closeChapters);
sheet.addEventListener("keydown", (event) => {
  if (event.key === "Escape") event.stopPropagation();
});
sheet.addEventListener("cancel", (event) => {
  event.preventDefault();
  dismissChapters();
});
q(".dismiss").onclick = dismissChapters;
outline.addEventListener("click", (event) => {
  if (sheet.open && event.target === outline.firstElementChild) event.preventDefault();
  if (desktop.matches || event.metaKey || event.ctrlKey || event.shiftKey) return;
  if (event.target.closest("a")) {
    if (sheet.open) dismissChapters();
    else {
      // Finish the header reflow before the browser resolves the fragment.
      outline.setAttribute("data-jump", "");
      outline.open = false;
      requestAnimationFrame(() => outline.removeAttribute("data-jump"));
    }
  }
});
function layout() {
  closeChapters();
  outline.open = desktop.matches;
  if (desktop.matches) sidebar.append(downloads);
  else q(".column > .back-posts:last-child").before(downloads);
  trail.hidden = desktop.matches;
  scrollBox = !desktop.matches && trail.dataset.trail === "open" ? spread : pageScroll;
  if (desktop.matches) sidebar.insertBefore(cut, q(".readout"));
  else trail.prepend(cut);
}
layout();
desktop.addEventListener("change", layout);

// Slide along the miniature landscape to scrub. A tap opens the same chapter list.
let dragStart,
  dragged = false;
trail.onpointerdown = (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  trail.setPointerCapture(event.pointerId);
  dragStart = event.clientX;
  dragged = false;
};
trail.onpointermove = trail.onpointerup = (event) => {
  if (!trail.hasPointerCapture(event.pointerId)) return;
  if (!dragged && Math.abs(event.clientX - dragStart) < 5) return;
  dragged = true;
  const rect = cut.getBoundingClientRect();
  jumpTo(distance() * clamp((event.clientX - rect.left) / rect.width));
};
trail.onclick = (event) => {
  if (dragged && event.detail) return;
  sheet.append(outline);
  outline.open = true;
  sheet.showModal();
};
trail.onkeydown = (event) => {
  const y = scrollBox.scrollTop;
  const top = scrollBox === spread ? spread.getBoundingClientRect().top : 0;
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
  const top = scrollBox === spread ? spread.getBoundingClientRect().top : 0;
  const chapter =
    progress >= 0.9999
      ? sections.at(-1)
      : sections.findLast(
          ({ heading }) => heading.getBoundingClientRect().top <= top + height() * 0.22
        ) || sections[0];
  if (current !== chapter) {
    current?.link.removeAttribute("aria-current");
    if (current?.details) current.details.open = false;
    if (chapter.details) chapter.details.open = true;
    chapter.link.setAttribute("aria-current", "location");
    current = chapter;
    if (desktop.matches && outline.open) {
      // Only scroll the chapter list, never the article, to reveal the active link.
      const bounds = outline.getBoundingClientRect();
      const link = chapter.link.getBoundingClientRect();
      if (link.top < bounds.top) outline.scrollTop += link.top - bounds.top;
      else if (link.bottom > bounds.bottom) outline.scrollTop += link.bottom - bounds.bottom;
    }
  }
  const percent = (distance() - scrollBox.scrollTop < 1 ? 100 : Math.floor(progress * 100)) + "%";
  setLabel(position, percent);
  walk(progress);
  if (!desktop.matches) {
    trail.setAttribute("aria-label", "Open chapters, " + percent + " read");
    const label = q(".trail-label", trail);
    const left = Math.ceil(Number(trail.dataset.minutes) * (1 - progress));
    const time = left ? left + " min left" : "Done";
    const text = { clock: time, split: percent + " · " + time }[trail.dataset.trail] || percent;
    setLabel(label, text);
  }
}
function enter({ index = 0, still = false, hash = "", y = 0, focus = false } = {}) {
  root.hidden = false;
  paused = still;
  root.toggleAttribute("data-still", still);
  scene = routes[index] || routes[0];
  useScene(scene);
  cut.hidden = false;
  const target = document.getElementById(hash);
  if (target && root.contains(target)) {
    target.scrollIntoView();
    target.focus({ preventScroll: true });
  } else {
    jumpTo(y);
    if (focus) q("#essay-heading").focus({ preventScroll: true });
  }
  update();
}
function exit() {
  closeChapters();
  root.hidden = true;
}
// Settle at a line boundary only after the native scroll gesture has ended.
spread.addEventListener("scrollend", () => {
  if (
    scrollBox !== spread ||
    !active() ||
    motion.matches ||
    paused ||
    (dragged && trail.matches(":active"))
  )
    return;
  const { top, left } = spread.getBoundingClientRect();
  const paragraph = document
    .elementFromPoint(left + spread.clientWidth / 2, top + 1)
    ?.closest(".prose p");
  if (!paragraph || paragraph.getBoundingClientRect().top >= top) return;
  const line = parseFloat(getComputedStyle(paragraph).lineHeight);
  const offset = top - paragraph.getBoundingClientRect().top;
  const adjustment = Math.round(offset / line) * line - offset;
  if (
    Math.abs(adjustment) > 1 &&
    scrollBox.scrollTop > line &&
    distance() - scrollBox.scrollTop > line
  )
    jumpTo(scrollBox.scrollTop + adjustment);
});
spread.addEventListener("scroll", update, { passive: true });
new ResizeObserver(update).observe(spread);
eventTarget.addEventListener("scroll", update, { passive: true });
eventTarget.addEventListener("resize", update);
new ResizeObserver(update).observe(root);
if (embedded) window.nebelaArticle = { enter, exit, scrollTop: () => scrollBox.scrollTop };
else {
  scene = routes[0];
  useScene(scene);
  cut.hidden = false;
  update();
}
