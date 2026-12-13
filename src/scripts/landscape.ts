import { places, type Scene } from "@/content/terrain";
import {
  changingPlace,
  mount,
  setPaused,
  step,
  cycle,
  selectCharacter,
  cancelPress,
  press,
  aim,
  nudge,
} from "./scene/engine.js";

const land = document.querySelector<HTMLElement>(".land")!;
const plate = land.querySelector<HTMLElement>(".plate")!;
const actor = land.querySelector<HTMLButtonElement>(".actor")!;
const motion = land.querySelector<HTMLButtonElement>(".motion")!;
const reduce = matchMedia("(prefers-reduced-motion: reduce)");
const desk = land.dataset.art === "desk";
let paused = reduce.matches;
let visible = false;
let frame = 0,
  last = 0;
let version = 0;
let selected = 0;
let stamp = "";
let crossing = 0;
let changing = false;
let lastTurn = -Infinity;
export function turning() {
  return changing || changingPlace() || performance.now() - lastTurn < 290;
}
const names: Record<string, string> = {
  walk: "Walker",
  photo: "Photographer",
  run: "Runner",
  code: "Programmer",
  read: "Reader",
};

function tick(now: number) {
  const elapsed = now - last;
  if (!last || elapsed >= 1000 / 60 - 1) {
    step(last ? Math.min(elapsed / 1000, 0.065) : 0);
    last = now;
  }
  frame = requestAnimationFrame(tick);
}
function sync() {
  const running = visible && !paused && !document.hidden;
  land.dataset.paused = String(paused);
  land.dataset.running = String(running);
  motion.title = paused ? "Play motion" : "Pause motion";
  motion.setAttribute("aria-label", motion.title);
  if (!running) {
    cancelAnimationFrame(frame);
    frame = last = 0;
  } else if (!frame) frame = requestAnimationFrame(tick);
}
function loadMotion() {
  paused = reduce.matches;
  try {
    paused ||= localStorage.getItem("motion") === "paused";
  } catch {
    /* Optional storage */
  }
  setPaused(paused);
  sync();
}
const imageCache = new Map<string, Promise<HTMLImageElement>>();
function load(src: string) {
  let pending = imageCache.get(src);
  if (!pending) {
    pending = (async () => {
      const image = new Image();
      image.src = src;
      await image.decode();
      return image;
    })();
    pending.catch(() => imageCache.delete(src));
    imageCache.set(src, pending);
  }
  return pending;
}
const interests = document.querySelectorAll<HTMLButtonElement>(".intro [data-interest]");
function describe(name: string) {
  for (const button of interests) {
    button.setAttribute("aria-pressed", String(button.dataset.interest === name));
  }
  land.dataset.character = name;
  actor.title = "Next character · " + names[name] + " selected";
  actor.setAttribute("aria-label", actor.title);
}
function cross(direction: number) {
  crossing = direction;
  land.dispatchEvent(new CustomEvent("travel", { detail: direction }));
  crossing = 0;
}
async function render(direction = 0) {
  if (!land.clientWidth || !land.clientHeight) return;
  const { id } = places[selected];
  const key = [
    id,
    land.clientWidth,
    land.clientHeight,
    innerHeight,
    Math.round(document.querySelector(".field")!.getBoundingClientRect().height),
    document.documentElement.dataset.theme,
  ].join("/");
  if (stamp === key) return;
  stamp = key;
  const token = ++version;
  let pair;
  try {
    pair = await Promise.all([load("/photos/" + id + ".jpg"), load("/scenes/" + id + ".png")]);
  } catch {
    if (token === version) {
      land.dataset.fallback = "";
      stamp = "";
      changing = false;
    }
    return;
  }
  if (token !== version) return;
  const [photo, mask] = pair;
  await mount(selected, Object.assign(photo, { mask }), direction, cross, () => token === version);
  if (token !== version) return;
  changing = false;
  if (!desk) {
    actor.disabled = false;
    actor.removeAttribute("aria-hidden");
    actor.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight");
    describe(land.dataset.character!);
  }
  motion.hidden = false;
  sync();
}
export function setScene(id: Scene) {
  selected = Math.max(
    0,
    places.findIndex((p) => p.id === id)
  );
  if (land.dataset.art !== id) {
    changing = true;
    lastTurn = performance.now();
  }
  land.dataset.art = id;
  void render(crossing);
}
if (!desk) {
  if (interests.length) {
    selectCharacter("walk");
    describe("walk");
    for (const button of interests) {
      button.disabled = false;
      button.addEventListener("click", () => {
        const name = button.dataset.interest!;
        selectCharacter(name);
        describe(name);
      });
    }
  }
  function nextCharacter() {
    const kind = cycle();
    if (kind) describe(kind === "travel" ? "walk" : kind);
  }
  actor.addEventListener("click", nextCharacter);
  const brand = document.querySelector<HTMLButtonElement>("button.brand");
  if (brand) {
    brand.disabled = false;
    brand.addEventListener("click", nextCharacter);
  }
  actor.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      nudge(event.key === "ArrowLeft" ? -1 : 1);
    }
  });
  let down = 0;
  function point(event: PointerEvent) {
    const rect = plate.getBoundingClientRect();
    aim((event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height, true);
  }
  plate.addEventListener("pointermove", point);
  plate.addEventListener("pointerleave", () => aim(0.5, 0.5, false));
  plate.addEventListener("pointerdown", (event) => {
    if (
      !event.isPrimary ||
      event.button ||
      actor.contains(event.target as Node) ||
      !land.dataset.ready
    )
      return;
    point(event);
    down = performance.now();
    plate.setPointerCapture(event.pointerId);
    press(true);
  });
  plate.addEventListener("pointerup", (event) => {
    if (!plate.hasPointerCapture(event.pointerId)) return;
    point(event);
    press(false, performance.now() - down < 263);
  });
  plate.addEventListener("pointercancel", cancelPress);
}
motion.addEventListener("click", () => {
  paused = !paused;
  try {
    localStorage.setItem("motion", paused ? "paused" : "playing");
  } catch {
    /* Optional storage */
  }
  setPaused(paused);
  sync();
});
reduce.addEventListener("change", loadMotion);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) loadMotion();
});
document.addEventListener("visibilitychange", sync);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe(land);
const refresh = () => void render();
const resize = new ResizeObserver(refresh);
resize.observe(land);
resize.observe(document.querySelector(".field")!);
new MutationObserver(refresh).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
loadMotion();
// The cover chooses its initial scene from history in cover.ts.
if (!document.querySelector(".rail")) setScene(land.dataset.art as Scene);
