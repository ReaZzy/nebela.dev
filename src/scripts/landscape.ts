import type { TransitionBeforeSwapEvent } from "astro:transitions/client";
import { keepPhoneLandscape } from "./scene/navigation";
import { initCover } from "./cover";
import { fitPhoneScene } from "./scene/crop.ts";
import { warmRenderer } from "./scene/renderer.ts";
import { places, type Scene } from "@/content/terrain";
import {
  changingPlace,
  prepareScene,
  pick,
  bindScene,
  setPaused,
  step,
  cycle,
  selectCharacter,
  cancelPress,
  takePhoto,
  press,
  aim,
  nudge,
} from "./scene/engine.ts";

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
let field = document.querySelector<HTMLElement>(".field")!;
let pending: AbortController | undefined;
declare global {
  interface Window {
    landscapeRequest?: { id: string; pair: Promise<[Response, Response]> };
  }
}
// Cache the eight pairs as compressed files. Decoded full-size images
// can be released as soon as the renderer has sampled their colours.
const sources = new Map<string, Promise<[Blob, Blob]>>();
let selected = 0;
let stamp = "";
let crossing = 0;
let travel = 0;
let morph = false;
let preparingTheme = false;
let morphGen = 0;
let outgoingBottom: number | undefined;
let glide: Animation | undefined;
let incoming: Scene | undefined;
let changing = false;
let lastTurn = -Infinity;
function turning() {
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
  // Use elapsed time at the display's refresh rate. A 16 ms cutoff
  // discards every other frame on a 90 Hz display.
  step(last ? Math.min((now - last) / 1000, 0.065) : 0);
  last = now;
  if ((visible || changingPlace()) && !paused && !document.hidden) {
    frame = requestAnimationFrame(tick);
  } else {
    frame = last = 0;
    land.dataset.running = "false";
  }
}
function sync() {
  const running =
    (visible || changingPlace()) && !paused && !document.hidden && !!land.dataset.ready;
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
async function load(id: string) {
  const request = window.landscapeRequest;
  delete window.landscapeRequest;
  const [photo, mask] = await (request?.id === id
    ? request.pair
    : Promise.all([fetch("/photos/" + id + "-small.webp"), fetch("/scenes/" + id + ".png")]));
  if (!photo.ok || !mask.ok) throw new Error("Missing photograph or mask for " + id);
  return Promise.all([photo.blob(), mask.blob()]);
}
function sourceFor(id: string) {
  let pair = sources.get(id);
  if (!pair) {
    pair = load(id);
    sources.set(id, pair);
    pair.catch(() => sources.delete(id));
  }
  return pair;
}
// A cached print has neither original in memory. Only the photographer
// needs the colour preview again, never the mask or the full gallery JPEG.
async function previewFor(id: string) {
  const pair = sources.get(id);
  const image = new Image();
  const url = pair && URL.createObjectURL((await pair)[0]);
  try {
    image.src = url ?? "/photos/" + id + "-small.webp";
    await image.decode();
    return image;
  } finally {
    if (url) URL.revokeObjectURL(url);
  }
}
// Keep the original poses before the landscape replaces them with its animated rig.
// About can be the first page or a later client-side navigation.
const [walker, photographer, runner, coder] =
  actor.querySelectorAll<SVGSVGElement>(".pose .figure");
const portraits: Record<string, SVGSVGElement> = {
  walk: walker,
  photo: photographer,
  run: runner,
  code: coder,
  read: coder,
};
function previewInterest(name: string) {
  const preview = field.querySelector<HTMLElement>(".interest-preview");
  if (!preview || preview.dataset.character === name) return;
  const figure = portraits[name].cloneNode(true) as SVGSVGElement;
  if (name === "read") {
    const prop = document.querySelector<HTMLTemplateElement>("#reading-prop")!;
    figure
      .querySelector(".laptop")!
      .replaceWith(prop.content.querySelector(".book")!.cloneNode(true));
  }
  preview.dataset.character = name;
  preview.replaceChildren(figure);
}
let interests = document.querySelectorAll<HTMLButtonElement>(".intro [data-interest]");
let pageControls: AbortController | undefined;
// Client-side navigation reuses the landscape and skips the head's
// first-paint script. Use the same URL, history and session precedence.
function sceneFor(url: URL | Location, historyScene?: string): Scene {
  let stored: string | null = null;
  try {
    stored = sessionStorage.getItem("reading-scene");
  } catch {
    /* Optional storage */
  }
  const saved =
    url.pathname === "/"
      ? (new URLSearchParams(url.search).get("scene") ?? historyScene ?? stored)
      : stored;
  return places.find((p) => p.id === saved)?.id ?? places[0].id;
}
function describe(name: string) {
  if (interests.length) previewInterest(name);
  for (const button of interests) {
    button.setAttribute("aria-pressed", String(button.dataset.interest === name));
  }
  land.dataset.character = name;
  actor.title =
    "Next character · " +
    names[name] +
    " selected" +
    (name === "photo" ? " · Tap the landscape or press ↑ to take a photo" : "");
  actor.setAttribute("aria-keyshortcuts", name === "photo" ? "ArrowUp" : "ArrowLeft ArrowRight");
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
    describe(land.dataset.character || "walk");
  }
}
function cross(direction: number) {
  crossing = direction;
  land.dispatchEvent(new CustomEvent("travel", { detail: direction }));
  crossing = 0;
}
function retryLocally() {
  if (pending) return;
  stamp = "";
  void render();
}
async function render(nextTheme?: string) {
  if (preparingTheme && !nextTheme) return;
  if (!land.dataset.ready && document.fonts?.status === "loading") {
    warmRenderer();
    await document.fonts.ready;
    if (preparingTheme && !nextTheme) return;
  }
  if (!land.clientWidth || !land.clientHeight) return;
  // A palette swap must not wait on a different, still-downloading scene.
  // The theme observer resumes the latest selection after the swap.
  const index = nextTheme ? pick : selected;
  const { id } = places[index];
  const theme = nextTheme ?? document.documentElement.dataset.theme;
  const key = [
    id,
    document.body.className,
    innerHeight,
    land.clientWidth,
    land.clientHeight,
    document.body.clientHeight,
    devicePixelRatio,
    Math.round(field.getBoundingClientRect().height),
    theme,
  ].join("/");
  if (stamp === key) return;
  stamp = key;
  pending?.abort();
  pending = new AbortController();
  const { signal } = pending;
  warmRenderer();
  let mount: Awaited<ReturnType<typeof prepareScene>>;
  try {
    mount = await prepareScene({
      index,
      sources: () => sourceFor(id),
      preview: () => previewFor(id),
      travel: nextTheme ? 0 : travel,
      morph: !nextTheme && morph,
      desk,
      callback: cross,
      signal,
      retry: retryLocally,
      dark: theme === "dark",
    });
  } catch (error) {
    if (!signal.aborted) {
      console.error("Could not display the landscape", error);
      pending = undefined;
      sources.delete(id);
      land.dataset.fallback = "";
      stamp = "";
      changing = false;
    }
    return;
  }
  if (!mount) return;
  const commit = () => {
    const kind = mount();
    if (!kind) return;
    delete land.dataset.fallback;
    pending = undefined;
    if (!nextTheme) {
      changing = morph = false;
      travel = 0;
    }
    land.dataset.character = kind === "travel" ? "walk" : kind;
    updateActorControls();
    motion.hidden = false;
    sync();
  };
  if (nextTheme) return commit;
  commit();
}
// A native view transition snapshots its callback's result. Prepare while
// the current scene is still moving, then install it in that callback.
export interface ThemePreparation {
  theme: string;
  ready?: Promise<(() => void) | undefined>;
}
land.addEventListener("prepare-theme", (event) => {
  const { detail } = event as CustomEvent<ThemePreparation>;
  if (!land.dataset.ready) return;
  preparingTheme = true;
  detail.ready = render(detail.theme).then((commit) => () => {
    preparingTheme = false;
    commit?.();
  });
});

function setScene(id: Scene, fromNavigation = false) {
  selected = Math.max(
    0,
    places.findIndex((p) => p.id === id)
  );
  travel = crossing;
  morph = fromNavigation;
  if (land.dataset.ready && (land.dataset.art !== id || morph)) {
    changing = true;
    lastTurn = performance.now();
  }
  land.dataset.art = id;
  if (morph) stamp = "";
  void render();
}
function nextCharacter() {
  if (desk) return;
  const kind = cycle();
  if (kind) describe(kind === "travel" ? "walk" : kind);
}
function bindPageControls(fromNavigation = false) {
  bindScene(field);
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
    describe(land.dataset.character || "walk");
  }
  const brand = document.querySelector<HTMLButtonElement>("button.brand");
  if (!desk && brand) {
    brand.disabled = false;
    brand.addEventListener("click", nextCharacter, { signal });
  }
  const rail = field.querySelector<HTMLElement>(".rail");
  const initial = fromNavigation
    ? sceneFor(location, history.state?.scene)
    : (document.documentElement.dataset.scene as Scene) || places[0].id;
  if (rail) initCover(rail, initial, setScene, turning, signal, fromNavigation);
  else {
    // The router replaces the root attributes while the landscape persists.
    document.documentElement.dataset.scene = initial;
    setScene(initial, fromNavigation);
  }
}
actor.addEventListener("click", nextCharacter);
actor.addEventListener("keydown", (event) => {
  if (desk) return;
  if (event.key === "ArrowUp" && land.dataset.character === "photo") {
    event.preventDefault();
    if (!event.repeat) takePhoto();
    return;
  }
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    nudge(event.key === "ArrowLeft" ? -1 : 1);
  }
});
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
  plate.setPointerCapture(event.pointerId);
  press(true);
});
plate.addEventListener("pointerup", (event) => {
  if (!plate.hasPointerCapture(event.pointerId)) return;
  point(event);
  press(false);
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
window.addEventListener("pagehide", (event) => {
  // Keep the live renderer intact when the browser can restore this page.
  if (!event.persisted) pending?.abort();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) loadMotion();
});
document.addEventListener("visibilitychange", sync);
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  sync();
}).observe(land);
const refresh = () => void render();
let resizeTimer = 0;
const scheduleResize = () => {
  requestAnimationFrame(fitPhoneScene);
  // The initial selection is requested directly. Coalesce live resizes
  // without interrupting the character or repeatedly decoding its photo.
  clearTimeout(resizeTimer);
  resizeTimer = window.setTimeout(refresh, 90);
};
const resize = new ResizeObserver(scheduleResize);
resize.observe(land);
resize.observe(field);
// The visible crop can change while the full-screen canvas stays the same size.
window.addEventListener("resize", scheduleResize);
window.visualViewport?.addEventListener("resize", fitPhoneScene);
new MutationObserver(refresh).observe(document.documentElement, {
  attributes: true,
  attributeFilter: ["data-theme"],
});
const landscapeRoutes = new Set(["/", "/about/", "/blog/"]);
document.addEventListener("astro:before-preparation", (event) => {
  const nav = event as Event & { to?: URL; navigationType?: string };
  const targetPath = nav.to?.pathname.replace(/\/?$/, "/");
  if (!nav.to || !targetPath || !landscapeRoutes.has(targetPath)) return;
  morphGen++;
  document.documentElement.dataset.landMorph = "";
  const saved = nav.navigationType === "traverse" ? history.state?.scene : undefined;
  void sourceFor(sceneFor(nav.to, saved));
});
document.addEventListener("astro:before-swap", (event) => {
  const swap = event as TransitionBeforeSwapEvent;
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
  if (incomingLand) keepPhoneLandscape(swap, field);
  incoming = incomingLand?.dataset.art as Scene | undefined;
  outgoingBottom = incoming && land.dataset.ready ? land.getBoundingClientRect().bottom : undefined;
  pending?.abort();
  pending = undefined;
  preparingTheme = false;
  clearTimeout(resizeTimer);
  pageControls?.abort();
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
  const next = document.querySelector<HTMLElement>(".field");
  if (!next || !incoming || !land.isConnected) return;
  resize.unobserve(field);
  field = next;
  fitPhoneScene();
  resize.observe(field);
  land.dataset.persisted = "";
  glide?.cancel();
  // Cover a taller page immediately, even while the next print is pending.
  land.style.setProperty(
    "--altitude",
    Math.max(land.clientHeight, document.body.clientHeight) + "px"
  );
  if (outgoingBottom !== undefined && !paused && !reduce.matches) {
    const delta = outgoingBottom - land.getBoundingClientRect().bottom;
    if (Math.abs(delta) > 2 && Math.abs(delta) < 260) {
      glide = land.animate(
        [{ transform: `translateY(${delta}px)` }, { transform: "translateY(0)" }],
        {
          duration: 420,
          easing: "cubic-bezier(0.18, 0.75, 0.22, 1)",
        }
      );
    }
  }
  desk = incoming === "desk";
  land.dataset.art = incoming;
  incoming = undefined;
  bindPageControls(true);
});

loadMotion();
bindPageControls();
