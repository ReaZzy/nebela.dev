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
let desk = land.dataset.art === "desk";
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
let pendingRole: "walk" | "code" | null = desk ? "code" : "walk";
let morphGen = 0;
let outgoingBottom: number | null = null;
let pendingRoute: { art: Scene; character: "walk" | "code"; isCover: boolean } | null = null;
let currentField = document.querySelector<HTMLElement>(".field")!;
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
  if ((visible || changingPlace()) && !paused && !document.hidden) {
    frame = requestAnimationFrame(tick);
  } else {
    frame = last = 0;
    land.dataset.running = "false";
  }
}
function sync() {
  const running = (visible || changingPlace()) && !paused && !document.hidden;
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
const preloadBag = (
  window as Window & { __landPreload?: Record<string, Promise<HTMLImageElement>> }
).__landPreload;
function load(src: string, priority: "high" | "auto" = "high") {
  let pending = imageCache.get(src);
  if (!pending) {
    const preloaded = preloadBag?.[src];
    if (preloaded) {
      delete preloadBag[src];
      pending = preloaded;
    } else {
      pending = (async () => {
        const image = new Image();
        image.fetchPriority = priority;
        image.decoding = "async";
        image.src = src;
        await image.decode();
        return image;
      })();
    }
    pending.catch(() => imageCache.delete(src));
    imageCache.set(src, pending);
  }
  return pending;
}
let interests = document.querySelectorAll<HTMLButtonElement>(".intro [data-interest]");
let pageControls: AbortController | undefined;
function savedScene(): Scene {
  try {
    const stored = sessionStorage.getItem("reading-scene");
    if (stored && places.some((p) => p.id === stored)) return stored as Scene;
  } catch {
    /* Optional storage */
  }
  return places[0].id;
}
function prefetchScene(id: string) {
  const place = places.find((p) => p.id === id)?.id ?? places[0].id;
  void load("/photos/" + place + ".jpg", "auto").catch(() => {});
  void load("/scenes/" + place + ".png", "auto").catch(() => {});
}
function describe(name: string) {
  for (const button of interests) {
    button.setAttribute("aria-pressed", String(button.dataset.interest === name));
  }
  land.dataset.character = name;
  actor.title = "Next character · " + names[name] + " selected";
  actor.setAttribute("aria-label", actor.title);
}
function updateActorControls() {
  if (desk) {
    actor.disabled = true;
    actor.setAttribute("aria-hidden", "true");
    actor.removeAttribute("aria-keyshortcuts");
    actor.removeAttribute("aria-label");
    actor.removeAttribute("title");
    land.dataset.character = "code";
  } else {
    actor.disabled = false;
    actor.removeAttribute("aria-hidden");
    actor.setAttribute("aria-keyshortcuts", "ArrowLeft ArrowRight");
    describe(land.dataset.character === "code" ? "walk" : land.dataset.character || "walk");
  }
}
function cross(direction: number) {
  crossing = direction;
  land.dispatchEvent(new CustomEvent("travel", { detail: direction }));
  crossing = 0;
}
async function render(direction = 0, morph = false) {
  if (!land.clientWidth || !land.clientHeight) return;
  const field = document.querySelector<HTMLElement>(".field");
  if (!field) return;
  const { id } = places[selected];
  const key = [
    id,
    document.body.className,
    pendingRole ?? "",
    land.clientWidth,
    land.clientHeight,
    innerHeight,
    Math.round(field.getBoundingClientRect().height),
    document.documentElement.dataset.theme,
  ].join("/");
  if (stamp === key && !morph) return;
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
  const kind = await mount(
    selected,
    Object.assign(photo, { mask }),
    direction,
    cross,
    () => token === version,
    { morph, role: pendingRole }
  );
  if (token !== version) return;
  changing = false;
  if (kind) land.dataset.character = kind === "travel" ? "walk" : kind;
  updateActorControls();
  motion.hidden = false;
  sync();
}
export function setScene(
  id: Scene,
  options: { morph?: boolean; role?: "walk" | "code" | null } = {}
) {
  selected = Math.max(
    0,
    places.findIndex((p) => p.id === id)
  );
  if (options.role !== undefined) pendingRole = options.role;
  desk = id === "desk" || pendingRole === "code";
  if (land.dataset.art !== id || options.morph) {
    changing = true;
    lastTurn = performance.now();
  }
  land.dataset.art = id;
  if (options.morph) stamp = "";
  void render(crossing, Boolean(options.morph));
}
function nextCharacter() {
  if (desk) return;
  const kind = cycle();
  if (kind) describe(kind === "travel" ? "walk" : kind);
}
function bindPageControls() {
  pageControls?.abort();
  pageControls = new AbortController();
  const { signal } = pageControls;
  interests = document.querySelectorAll<HTMLButtonElement>(".intro [data-interest]");
  if (!desk && interests.length) {
    for (const button of interests) {
      button.disabled = false;
      button.addEventListener(
        "click",
        () => {
          const name = button.dataset.interest!;
          selectCharacter(name);
          describe(name);
        },
        { signal }
      );
    }
    describe(land.dataset.character === "code" ? "walk" : land.dataset.character || "walk");
  }
  const brand = document.querySelector<HTMLButtonElement>("button.brand");
  if (!desk && brand) {
    brand.disabled = false;
    brand.addEventListener("click", nextCharacter, { signal });
  }
}
actor.addEventListener("click", nextCharacter);
actor.addEventListener("keydown", (event) => {
  if (desk) return;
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
plate.addEventListener("pointermove", (event) => {
  if (!desk) point(event);
});
plate.addEventListener("pointerleave", () => {
  if (!desk) aim(0.5, 0.5, false);
});
plate.addEventListener("pointerdown", (event) => {
  if (
    desk ||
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
resize.observe(currentField);
new MutationObserver(refresh).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});

const landscapeRoutes = new Set(["/", "/about/", "/blog/"]);
document.addEventListener("astro:before-preparation", (event) => {
  const nav = event as Event & { to?: URL };
  const targetPath = nav.to?.pathname.replace(/\/?$/, "/");
  if (!targetPath || !landscapeRoutes.has(targetPath)) return;
  morphGen++;
  document.documentElement.dataset.landMorph = "";
  const nextScene = new URLSearchParams(nav.to?.search).get("scene") || savedScene();
  prefetchScene(nextScene);
});

document.addEventListener("astro:before-swap", (event) => {
  const swap = event as Event & {
    newDocument: Document;
    viewTransition?: { finished: Promise<void> };
  };
  const nextRoot = swap.newDocument.documentElement;
  nextRoot.dataset.js = "";
  nextRoot.dataset.navigation = "";
  if (document.documentElement.dataset.theme) {
    nextRoot.dataset.theme = document.documentElement.dataset.theme;
  }
  if (document.documentElement.hasAttribute("data-land-morph")) {
    nextRoot.dataset.landMorph = "";
  }
  const incomingLand = swap.newDocument.querySelector<HTMLElement>(".land");
  if (incomingLand && land.dataset.ready) {
    // Hold the current actor width and vertical baseline across the swap so
    // the character never snaps to the destination size before the morph starts.
    actor.style.width = actor.offsetWidth + "px";
    outgoingBottom = land.getBoundingClientRect().bottom;
  } else {
    outgoingBottom = null;
  }
  pendingRoute = incomingLand
    ? {
        art: (incomingLand.dataset.art as Scene) || "cottage",
        character: (incomingLand.dataset.character as "walk" | "code") || "walk",
        isCover: Boolean(swap.newDocument.querySelector(".rail")),
      }
    : null;
  const gen = morphGen;
  const clear = () => {
    if (gen === morphGen) delete document.documentElement.dataset.landMorph;
  };
  if (swap.viewTransition?.finished) {
    swap.viewTransition.finished.then(clear, clear);
  } else {
    requestAnimationFrame(clear);
  }
});

document.addEventListener("astro:after-swap", () => {
  const nextField = document.querySelector<HTMLElement>(".field");
  if (nextField && nextField !== currentField) {
    resize.unobserve(currentField);
    currentField = nextField;
    resize.observe(currentField);
  }
  land.dataset.persisted = "";
  // Immediately stretch the sky to cover the new page height so the top of
  // the viewport never flashes uncolored while the destination print builds.
  land.style.setProperty("--altitude", document.body.clientHeight + "px");
  const prevBottom = outgoingBottom;
  outgoingBottom = null;
  if (prevBottom !== null && !paused && !reduce.matches) {
    const deltaY = prevBottom - land.getBoundingClientRect().bottom;
    if (Math.abs(deltaY) > 2 && Math.abs(deltaY) < 260) {
      land.getAnimations().forEach((a) => a.cancel());
      land.animate([{ transform: `translateY(${deltaY}px)` }, { transform: "translateY(0)" }], {
        duration: 420,
        easing: "cubic-bezier(0.18, 0.75, 0.22, 1)",
      });
    }
  }
  const route = pendingRoute;
  pendingRoute = null;
  if (route) {
    desk = route.art === "desk" || route.character === "code";
    bindPageControls();
    if (!route.isCover) {
      setScene(savedScene(), { morph: true, role: route.character });
    }
  } else {
    bindPageControls();
  }
});

bindPageControls();
loadMotion();
// The cover chooses its initial scene from history in cover.ts.
if (!document.querySelector(".rail")) setScene(savedScene(), { role: desk ? "code" : "walk" });
