import trail from "@/content/reading-trail.json";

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
const torso = walker.querySelector(".body")!;
const legs = walker.querySelectorAll(".back, .front");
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
  const region = picture.querySelector("div")!;
  for (const a of document.querySelectorAll<HTMLAnchorElement>(".prose .sketch a")) {
    a.addEventListener("click", (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      const drawing = a.querySelector("img")!.cloneNode() as HTMLImageElement;
      drawing.loading = "eager";
      region.replaceChildren(drawing);
      picture.showModal();
      region.scrollTo(0, 0);
    });
  }
  for (const modal of [dialog, picture]) {
    modal.addEventListener("click", (event) => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        modal.close();
    });
  }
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
