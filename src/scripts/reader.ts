import { readingPosition } from "./reading-position";
import { trackReading } from "./readership";
import { attachZoom } from "./zoom";
import trails from "@/content/reading-trail.json";

const bar = document.querySelector<HTMLElement>(".way")!;
const details = bar.querySelector("details")!;
const menu = bar.querySelector<HTMLElement>(".outline")!;
const pane = bar.querySelector<HTMLElement>(".outline-home")!;
const trigger = bar.querySelector<HTMLButtonElement>(".open-menu")!;
const dialog = document.querySelector<HTMLDialogElement>("#sections")!;
const holder = dialog.querySelector(".holder")!;
const meter = bar.querySelector<HTMLElement>(".meter")!;
const slug = document.querySelector<HTMLElement>("article[data-post]")?.dataset.post;
const trackRead = import.meta.env.PROD && slug ? trackReading(slug) : undefined;
const percent = meter.querySelector<HTMLElement>(".percent")!;
const track = meter.querySelector<SVGElement>(".line")!;
const walker = meter.querySelector<SVGElement>(".figure")!;
const torso = walker.querySelector<SVGElement>(".body")!;
const legs = walker.querySelectorAll<SVGElement>(".back, .front");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const sections = [...menu.querySelectorAll("a")].map((link) => ({
  link,
  top: 0,
  heading: document.getElementById(link.hash.slice(1))!,
}));
const groups = [...menu.querySelectorAll<HTMLButtonElement>(".fold")].map((button) => {
  const branch = button.nextElementSibling as HTMLElement;
  const row = button.parentElement!;
  const expand = (open: boolean) => {
    button.setAttribute("aria-expanded", String(open));
    branch.inert = !open;
  };
  button.addEventListener("click", () => {
    expand(branch.inert);
    arrangeOutline();
  });
  expand(false);
  button.hidden = false;
  return { row, branch, expand };
});

// Keep the article and the top-level rows in their original layout slots.
// Only the sections after an open branch need a visual offset.
const rows = [...menu.querySelectorAll<HTMLElement>(":scope > ol > li")];
const branchHeights = new WeakMap<Element, number>();
function arrangeOutline() {
  const heights = new Map(
    groups.map(({ row, branch }) => [
      row,
      branch.inert ? 0 : (branchHeights.get(branch) ?? branch.offsetHeight),
    ])
  );
  let offset = 0;
  for (const row of rows) {
    row.style.transform = `translateY(${offset}px)`;
    offset += heights.get(row) ?? 0;
  }
  menu.style.paddingBottom = offset + "px";
}
function revealCurrent() {
  if (!active || compact || !details.open || menu.contains(document.activeElement)) return;
  const rect = pane.getBoundingClientRect();
  const link = active.link.getBoundingClientRect();
  if (link.top < rect.top) pane.scrollTop += link.top - rect.top;
  else if (link.bottom > rect.bottom) pane.scrollTop += link.bottom - rect.bottom;
}
let active: (typeof sections)[number] | undefined;
let compact: boolean | undefined;
let request = 0;
let measureSections = true;
let inset = 0;
let distance = 0;
let previousFraction = -1;
let previousTarget = -1;
let lastFrame = 0;

const cut = meter.querySelector<HTMLElement>(".cut")!;
const trail = trails.find((t) => t.surface === bar.dataset.surface) ?? trails[0];
if (trail !== trails[0]) {
  const { w, h, ground } = trail;
  cut.style.setProperty("--walker", (16 / w) * 100 + "%");
  track.setAttribute("viewBox", "0 0 " + w + " " + h);
  track
    .querySelector("path")!
    .setAttribute("d", "M" + ground.map((y, i) => i + 0.5 + " " + y).join("L"));
}
const swim = document.createElementNS("http://www.w3.org/2000/svg", "g");
if (trail.water) {
  swim.innerHTML =
    '<path stroke="var(--fir)" stroke-width="6" fill="none" d="M7 105q11-6 22 0t22 0 22 0 22 0 22 0 22 0"/>';
  const head = torso.querySelector(".nod")!.cloneNode(true) as SVGElement;
  head.setAttribute("transform", "translate(-22 57) scale(1.45) rotate(18 62 25)");
  swim.append(head);
  walker.append(swim);
}

// The trail is a position indicator only. Scrolling the document is always native.
function drawProgress(target: number, now: number) {
  const label = Math.floor(target * 100) + "%";
  if (percent.textContent !== label) percent.textContent = label;
  const name = `Contents, ${label} read`;
  if (trigger.getAttribute("aria-label") !== name) trigger.setAttribute("aria-label", name);

  // Follow small scroll increments exactly, including pauses and reversals.
  // Only ease a jump of 1–20% and its remaining frames at the same target.
  const change = Math.abs(target - previousTarget);
  previousTarget = target;
  let fraction = target;
  const delta = target - previousFraction;
  if (
    compact &&
    !reduced.matches &&
    (change === 0 || change >= 0.01) &&
    Math.abs(delta) < 0.2 &&
    Math.abs(delta) > 0.0005
  ) {
    const elapsed = Math.min(32, now - lastFrame);
    fraction = target - delta * Math.exp(-elapsed / 46);
    queue();
  }
  lastFrame = now;
  if (fraction === previousFraction) return;
  previousFraction = fraction;
  const { w, ground } = trail;
  const x = 8 + (w - 16) * fraction;
  const i = Math.floor(x - 0.5);
  const y = ground[i] + (ground[i + 1] - ground[i]) * (x - 0.5 - i);
  const step = reduced.matches ? 0 : Math.sin((x - 8) * 0.48);
  const tilt = Math.max(-7, Math.min(7, (ground[i + 3] - ground[i - 3]) * 1.6));
  // Translate relative to the 16-unit walker, scaled with the trail.
  walker.style.transform = `translate(${(x / 16) * 100}%, ${((y - 13.84) / ((16 * 116) / 120)) * 100}%)`;
  if (trail.water) {
    const submerged = x < trail.water;
    swim.style.display = submerged ? "" : "none";
    torso.style.display = submerged ? "none" : "";
    for (const leg of legs) leg.style.display = torso.style.display;
  }
  legs.forEach((leg, j) =>
    leg.setAttribute("transform", `rotate(${(j ? -1 : 1) * (-25 + step * 17)} 59 71)`)
  );
  torso.setAttribute("transform", `rotate(${step * 2 - tilt} 59 71)`);
  const progress = fraction === 0 || fraction === 1 ? fraction : x / w;
  track.style.clipPath = `inset(0 ${(1 - progress) * 100}% 0 0)`;
}

function refresh(now: number) {
  request = 0;
  // Measure document offsets after reflow, never for every heading on every scroll.
  const position = scrollY;
  if (measureSections) {
    distance = document.documentElement.scrollHeight - innerHeight;
    for (const section of sections)
      section.top = section.heading.getBoundingClientRect().top + position;
    measureSections = false;
  }
  const { current, fraction } = readingPosition(sections, position, distance, inset);
  trackRead?.(fraction);
  if (current !== active) {
    for (const { row, branch, expand } of groups) {
      const reading = row.contains(current.link);
      if (!active || reading !== row.contains(active.link)) {
        if (reading || !branch.contains(document.activeElement)) expand(reading);
      }
    }
    active?.link.removeAttribute("aria-current");
    // The restored chapter is already current on arrival. Animate later changes only.
    menu.classList.toggle("chapter-changed", Boolean(active));
    current.link.setAttribute("aria-current", "location");
    active = current;
    arrangeOutline();
    // Let the browser lay out the newly expanded row before reading the pane.
    if (!compact) requestAnimationFrame(revealCurrent);
  }
  drawProgress(fraction, now);
}

function queue() {
  if (!request) request = requestAnimationFrame(refresh);
}
function remeasure() {
  measureSections = true;
  queue();
}
function restore() {
  details.append(menu);
  arrangeOutline();
  trigger.setAttribute("aria-expanded", "false");
}

// Move the only outline between a sidebar and a modal, keeping all anchors usable without JS.
function resize() {
  const small = Boolean(getComputedStyle(bar).getPropertyValue("--compact"));
  if (small !== compact) {
    compact = small;
    if (dialog.open) dialog.close();
    restore();
    trigger.hidden = !small;
    details.open = !small;
    active?.link.removeAttribute("aria-current");
    active = undefined;
  }
  const height = small ? bar.offsetHeight : 0;
  bar.classList.toggle("tall", height > Math.max(74, innerHeight * 0.22));
  inset = small && getComputedStyle(bar).position === "sticky" ? height : 0;
  document.documentElement.style.setProperty("--bar", inset + "px");
  remeasure();
}
function enhance() {
  document.body.classList.add("ready");
  meter.hidden = false;
  trigger.addEventListener("click", () => {
    holder.append(menu);
    dialog.showModal();
    arrangeOutline();
    trigger.setAttribute("aria-expanded", "true");
    if (active)
      dialog.scrollTop +=
        active.link.getBoundingClientRect().top -
        dialog.getBoundingClientRect().top -
        dialog.clientHeight * 0.35;
  });
  dialog.addEventListener("close", () => {
    if (!dialog.open && holder.contains(menu)) {
      restore();
      if (!trigger.hidden) trigger.focus({ preventScroll: true });
    }
  });
  for (const { link, heading } of sections) {
    link.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      if (dialog.open) {
        dialog.close();
        restore();
      }
      requestAnimationFrame(() => {
        heading.focus({ preventScroll: true });
        queue();
      });
    });
  }
  const picture = document.querySelector<HTMLDialogElement>("#picture")!;
  attachZoom(picture, ".prose .sketch a");
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
  menu.classList.add("folding");
  const observeBranches = new ResizeObserver((entries) => {
    for (const { target, contentRect } of entries) {
      if (contentRect.height) branchHeights.set(target, Math.round(contentRect.height));
      else branchHeights.delete(target);
    }
    arrangeOutline();
  });
  for (const { branch } of groups) observeBranches.observe(branch);
  menu.addEventListener("transitionend", (event) => {
    if (event.propertyName === "transform") revealCurrent();
  });
  resize();
  requestAnimationFrame(() => menu.classList.add("following"));
  // The compact layout hides the native target. Honor links on arrival
  // and when a visitor follows another fragment in this document.
  function followContentsLink() {
    if (!compact) return;
    let contents = false;
    try {
      contents = decodeURIComponent(location.hash.slice(1)) === details.id;
    } catch {
      // An invalid escape is not a link to the outline.
    }
    if (contents && !dialog.open) trigger.click();
    if (!contents && dialog.open) dialog.close();
  }
  followContentsLink();
  window.addEventListener("hashchange", followContentsLink);
  new ResizeObserver(resize).observe(bar);
  const measure = new ResizeObserver(remeasure);
  measure.observe(document.querySelector("article")!);
  measure.observe(document.querySelector(".spread")!);
  document
    .querySelector(".prose > h2")
    ?.addEventListener("animationend", remeasure, { once: true });
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("pageshow", remeasure);
  reduced.addEventListener("change", () => {
    previousFraction = -1;
    queue();
  });
  document.fonts.ready.then(remeasure);
}

if (typeof dialog.showModal === "function") enhance();
