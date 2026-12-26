import { AlbumCursor } from "./album";
import { attachZoom, type ZoomHandle } from "./zoom";
const lightbox = document.querySelector<HTMLDialogElement>("#lightbox")!;
const viewerCount = lightbox.querySelector("span")!;
const magnify = lightbox.querySelector<HTMLButtonElement>(".magnify")!;
const viewport = lightbox.querySelector<HTMLElement>(".viewport")!;
// One history entry for the entire lightbox session, not one per swipe.
let viewerHash: string | undefined;
const zoom: ZoomHandle | undefined =
  typeof lightbox.showModal === "function"
    ? attachZoom(lightbox, ".album .enlarge", () => {
        if (!history.state?.lightbox) history.pushState({ lightbox: true }, "");
        viewerHash = location.hash;
        setMagnification(false);
      })
    : undefined;

function setMagnification(active: boolean) {
  lightbox.toggleAttribute("data-zoomed", active);
  magnify.setAttribute("aria-pressed", String(active));
  viewport.tabIndex = active ? 0 : -1;
  if (active) {
    viewport.scrollTo(
      (viewport.scrollWidth - viewport.clientWidth) / 2,
      (viewport.scrollHeight - viewport.clientHeight) / 2
    );
    viewport.focus({ preventScroll: true });
  }
}

magnify.addEventListener("click", () => setMagnification(!lightbox.hasAttribute("data-zoomed")));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let finishFade: (() => void) | undefined;

function directionBetween(from: number, to: number): -1 | 1 {
  const total = shots.length;
  if (from === total - 1 && to === 0) return 1;
  if (from === 0 && to === total - 1) return -1;
  return to > from ? 1 : -1;
}

function crossfade(from: number, dir: -1 | 1) {
  const shot = shots[from];
  const layer = shot.querySelector<HTMLElement>(".enlarge")!;
  shot.dataset.outgoing = "";
  layer.inert = true;
  const animation = layer.animate(
    [
      { opacity: 1, transform: "translateX(0)" },
      { opacity: 0, transform: `translateX(${-dir * 10}px)` },
    ],
    {
      duration: 155,
      easing: "cubic-bezier(0.22, 0.61, 0.36, 1)",
      fill: "forwards",
    }
  );
  const finish = () => {
    if (finishFade !== finish) return;
    finishFade = undefined;
    delete shot.dataset.outgoing;
    layer.inert = false;
    animation.cancel();
  };
  finishFade = finish;
  animation.finished.then(finish, finish);
  count.animate([{ opacity: 0.6 }, { opacity: 1 }], 140);
}

// All frames and their fragment links are present before this single-frame enhancement.
const shots = [...document.querySelectorAll<HTMLElement>(".album figure")];
const links = [...document.querySelectorAll<HTMLAnchorElement>(".photo-index a")];
const pager = document.querySelector<HTMLElement>(".pager")!;
const count = pager.querySelector("span")!;
const [previous, next] = pager.querySelectorAll("a");
const heading = document.querySelector<HTMLElement>(".photo-head")!;
const seriesTitle = document.title;
const cursor = new AlbumCursor(shots.map((shot) => shot.id));

const images = shots.map((shot) => shot.querySelector("img")!);
const decoding = new Map<number, Promise<boolean>>();
const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
  ?.saveData;

function retryBrokenImage(image: HTMLImageElement) {
  if (!image.complete || image.naturalWidth) return;
  // decode() on a failed image rejects without starting a new request.
  // WebKit also ignores an assignment of the same src unless it was cleared.
  const src = image.getAttribute("src")!;
  image.removeAttribute("src");
  image.src = src;
}

function prepare(index: number, speculative = false) {
  const image = images[index];
  if (!speculative) image.fetchPriority = "high";
  const existing = decoding.get(index);
  if (existing) return existing;
  if (speculative) image.fetchPriority = "low";
  retryBrokenImage(image);
  image.loading = "eager";
  const ready = image.decode().then(
    () => true,
    () => {
      decoding.delete(index);
      return image.naturalWidth > 0;
    }
  );
  decoding.set(index, ready);
  return ready;
}

function pointPager(index: number) {
  const [before, after] = cursor.neighbors(index);
  previous.href = links[before].href;
  next.href = links[after].href;
}

function describePhoto(index: number) {
  const label = shots[index].querySelector("strong")!.textContent;
  const total = shots.length;
  count.textContent = `${String(index + 1).padStart(2, "0")} / ${String(total).padStart(2, "0")}`;
  const description = `${label}, photograph ${index + 1} of ${total}`;
  count.setAttribute("aria-label", description);
  viewerCount.textContent = count.textContent;
  viewerCount.setAttribute("aria-label", description);
  document.title = `${label} · ${seriesTitle}`;
}

function warmNeighbors(index: number) {
  if (saveData || shots.length < 2) return;
  const warm = () => {
    if (cursor.current !== index || cursor.pending !== undefined) return;
    for (const neighbor of cursor.neighbors(index)) void prepare(neighbor, true);
  };
  if (images[index].complete) warm();
  else images[index].addEventListener("load", warm, { once: true });
}

function show(scroll = false) {
  const index = cursor.request(location.hash);
  if (index === undefined) return;
  // Advance from the requested frame even if the previous one is still decoding.
  pointPager(index);
  const image = images[index];
  if (index === cursor.current) {
    // The initial frame is displayed before the browser finishes loading it.
    retryBrokenImage(image);
    // Back or a fresh selection can return to the same photo after a failure.
    if (!count.hasAttribute("aria-label")) describePhoto(index);
    return;
  }

  const display = () => {
    // History navigation can supersede an in-flight decode.
    const prev = cursor.current;
    if (!cursor.settle(index, true)) return;
    // Remember the focused action before the outgoing frame becomes inert.
    const focused = document.activeElement;
    finishFade?.();
    const dir = prev >= 0 ? directionBetween(prev, index) : 1;
    if (prev >= 0 && !reduced.matches) crossfade(prev, dir);
    if (prev >= 0) delete image.dataset.developing;
    shots.forEach((shot, i) => {
      shot.hidden = i !== index;
      if (i === index) links[i].setAttribute("aria-current", "location");
      else links[i].removeAttribute("aria-current");
    });
    if (focused && shots[prev]?.contains(focused)) {
      const action = [".enlarge", ".save", ".picture-links a:not(.save)"].find((selector) =>
        focused.matches(selector)
      );
      const target = action ? shots[index].querySelector<HTMLElement>(action) : null;
      if (!target) shots[index].tabIndex = -1;
      (target ?? shots[index]).focus({ preventScroll: true });
    }
    if (prev >= 0 && !reduced.matches) {
      const incoming = shots[index].querySelector<HTMLElement>(".enlarge");
      incoming?.animate(
        [
          { opacity: 0.72, transform: `translateX(${dir * 10}px)` },
          { opacity: 1, transform: "translateX(0)" },
        ],
        { duration: 180, easing: "cubic-bezier(0.18, 0.75, 0.22, 1)" }
      );
    }
    if (lightbox.open) {
      setMagnification(false);
      const enlarge = shots[index].querySelector<HTMLAnchorElement>(".enlarge");
      if (enlarge) zoom?.show(enlarge, dir);
    }
    describePhoto(index);
    warmNeighbors(index);
    if (scroll && heading.getBoundingClientRect().bottom < 0) heading.scrollIntoView();
  };

  if (cursor.current < 0) {
    image.loading = "eager";
    display();
  } else
    prepare(index).then((ready) => {
      if (ready) return display();
      // A failed request must not replace a good frame with a broken icon.
      if (!cursor.settle(index, false)) return;
      pointPager(cursor.current);
      history.replaceState(history.state, "", links[cursor.current].hash);
      if (viewerHash !== undefined) viewerHash = location.hash;
      for (const status of [count, viewerCount]) {
        status.removeAttribute("aria-label");
        status.textContent = "Retry";
      }
    });
}
if (!saveData) {
  links.forEach((link, index) => {
    const warm = () => {
      if (index !== cursor.current) void prepare(index, true);
    };
    link.addEventListener("pointerenter", warm);
    link.addEventListener("focus", warm);
  });
}
for (const link of [...links, previous, next]) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.button) return;
    event.preventDefault();
    if (viewerHash !== undefined) {
      history.replaceState(history.state, "", link.hash);
      viewerHash = link.hash;
    } else if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    show(!lightbox.open);
  });
}
lightbox.querySelector(".previous")!.addEventListener("click", () => previous.click());
lightbox.querySelector(".next")!.addEventListener("click", () => next.click());
document.addEventListener("keydown", (event) => {
  if (
    (event.target === viewport && lightbox.hasAttribute("data-zoomed")) ||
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

// Touch swipe left/right to step between photographs on album & lightbox.
const album = document.querySelector<HTMLElement>(".album");
for (const surface of [album, lightbox]) {
  if (!surface) continue;
  let startX = 0;
  let startY = 0;
  let tracking = false;
  surface.addEventListener(
    "touchstart",
    (event) => {
      if (event.touches.length !== 1 || lightbox.hasAttribute("data-zoomed")) {
        tracking = false;
        return;
      }
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      tracking = true;
    },
    { passive: true }
  );
  surface.addEventListener(
    "touchend",
    (event) => {
      if (!tracking || event.changedTouches.length !== 1) return;
      tracking = false;
      const dx = event.changedTouches[0].clientX - startX;
      const dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        (dx < 0 ? next : previous).click();
      }
    },
    { passive: true }
  );
}
window.addEventListener("hashchange", () => show());
// Escape, the close button and browser Back all return to the last viewed
// frame. Do not push another entry when restoring the viewer with Forward.
lightbox.addEventListener("close", () => {
  if (history.state?.lightbox && !lightbox.open) history.back();
});
function restoreViewer() {
  if (viewerHash !== undefined && !history.state?.lightbox) {
    if (location.hash !== viewerHash)
      history.replaceState(history.state, "", viewerHash || location.pathname + location.search);
    viewerHash = undefined;
    zoom?.dismiss();
    // Traversing back to a fragment can clear the dialog's restored focus
    // after popstate. Wait for native fragment handling before recovering it.
    requestAnimationFrame(() => {
      if (!lightbox.open && document.activeElement === document.body)
        shots[cursor.current]
          .querySelector<HTMLAnchorElement>(".enlarge")!
          .focus({ preventScroll: true });
    });
  }
  show();
  if (history.state?.lightbox && !lightbox.open && zoom)
    shots[cursor.current].querySelector<HTMLAnchorElement>(".enlarge")!.click();
}
window.addEventListener("popstate", restoreViewer);

pager.hidden = shots.length < 2;
restoreViewer();
