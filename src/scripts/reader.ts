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
let active: (typeof sections)[number] | undefined;
let compact: boolean | undefined;
let request = 0;
let measureSections = true;
let inset = 0;

let trail = trails[0];
try {
  const selected = sessionStorage.getItem("reading-scene");
  trail = trails.find((t) => t.surface === selected) ?? trail;
} catch {
  /* The cottage works without storage. */
}
const cut = meter.querySelector<HTMLElement>(".cut")!;
if (trail !== trails[0]) {
  const { w, h, surface, ground } = trail;
  cut.querySelector("img")!.src = "/writing/trail-" + surface + ".webp";
  cut.style.aspectRatio = w + "/" + h;
  cut.style.setProperty("--walker", (16 / w) * 100 + "%");
  cut.style.width = w + "px";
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
function drawProgress(fraction: number) {
  const { w, h, ground } = trail;
  const x = 8 + (w - 16) * fraction;
  const i = Math.floor(x - 0.5);
  const y = ground[i] + (ground[i + 1] - ground[i]) * (x - 0.5 - i);
  const step = reduced.matches ? 0 : Math.sin((x - 8) * 0.48);
  const tilt = Math.max(-7, Math.min(7, (ground[i + 3] - ground[i - 3]) * 1.6));
  walker.style.left = (x / w) * 100 + "%";
  walker.style.top = ((y - 13.84) / h) * 100 + "%";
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
  const label = Math.floor(fraction * 100) + "%";
  if (percent.textContent !== label) percent.textContent = label;
  const name = `Contents, ${label} read`;
  if (trigger.getAttribute("aria-label") !== name) trigger.setAttribute("aria-label", name);
}

function refresh() {
  request = 0;
  // Measure document offsets after reflow, never for every heading on every scroll.
  const position = scrollY;
  if (measureSections) {
    for (const section of sections)
      section.top = section.heading.getBoundingClientRect().top + position;
    measureSections = false;
  }
  const distance = document.documentElement.scrollHeight - innerHeight;
  const done = distance - position < 2;
  const threshold = Math.max(inset + 36, innerHeight * 0.19);
  const current =
    (done ? sections.at(-1) : sections.findLast(({ top }) => top <= position + threshold)) ??
    sections[0];
  if (current !== active) {
    active?.link.removeAttribute("aria-current");
    current.link.setAttribute("aria-current", "location");
    active = current;
    if (!compact && details.open && !menu.contains(document.activeElement)) {
      const rect = pane.getBoundingClientRect();
      const link = current.link.getBoundingClientRect();
      if (link.top < rect.top) pane.scrollTop += link.top - rect.top;
      else if (link.bottom > rect.bottom) pane.scrollTop += link.bottom - rect.bottom;
    }
  }
  drawProgress(done ? 1 : Math.max(0, position / Math.max(1, distance)));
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
    active = undefined;
  }
  bar.classList.toggle("tall", small && bar.offsetHeight > Math.max(74, innerHeight * 0.22));
  inset = small && getComputedStyle(bar).position === "sticky" ? bar.offsetHeight : 0;
  document.documentElement.style.setProperty("--bar", inset + "px");
  remeasure();
}
function enhance() {
  document.body.classList.add("ready");
  meter.hidden = false;
  trigger.addEventListener("click", () => {
    holder.append(menu);
    dialog.showModal();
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
  resize();
  if (compact && location.hash === "#contents") trigger.click();
  new ResizeObserver(resize).observe(bar);
  new ResizeObserver(remeasure).observe(document.querySelector("article")!);
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", queue, { passive: true });
  window.addEventListener("pageshow", remeasure);
  reduced.addEventListener("change", queue);
  document.fonts.ready.then(remeasure);
}

if (typeof dialog.showModal === "function") enhance();

const ink = document.querySelector<SVGElement>(".signature")!;
const sign = new IntersectionObserver(
  ([entry]) => {
    if (entry.intersectionRatio < 0.95) return;
    sign.disconnect();
    if (reduced.matches) return;
    const letters = [...ink.querySelectorAll<SVGPathElement>(":scope > g:first-child path")];

    const lengths = letters.map((el) => el.getTotalLength()),
      total = lengths.reduce((n, v) => n + v, 0);
    let delay = 0;
    letters.forEach((letter, i) => {
      const n = lengths[i],
        duration = (468 * n) / total;
      letter.animate(
        [
          { strokeDasharray: n + " " + n, strokeDashoffset: n, opacity: 0.08 },
          { strokeDasharray: n + " " + n, strokeDashoffset: 0, opacity: 1 },
        ],
        { duration, delay, fill: "backwards", easing: "ease-out" }
      );
      delay += duration;
    });
    ink.querySelector(":scope > g:last-child")!.animate(
      [
        { clipPath: "inset(0 100% 0 0)", opacity: 0.1 },
        { clipPath: "inset(0)", opacity: 1 },
      ],
      { duration: 236, delay: 345, fill: "backwards", easing: "cubic-bezier(.15,.55,.3,1)" }
    );
  },
  { threshold: 0.95 }
);
sign.observe(ink);
