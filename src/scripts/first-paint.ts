// Astro serializes these functions into classic scripts so they run during parsing.
// Each one must be self-contained. Escape markup in the serialized arguments.
export function inline<T extends unknown[]>(fn: (...args: T) => void, ...args: T) {
  return `(${fn})(...${JSON.stringify(args).replaceAll("<", "\\u003c")});`;
}

export function registerFonts(faces: string[][]) {
  // Register first-paint glyphs synchronously so cold loads and scroll
  // restoration use the same line breaks. CSS covers other characters.
  function decode(base64: string) {
    if (Uint8Array.fromBase64) return Uint8Array.fromBase64(base64);
    const data = atob(base64);
    const bytes = new Uint8Array(data.length);
    for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
    return bytes;
  }
  if (window.FontFace && document.fonts) {
    for (const [family, url, weight] of faces) {
      if ([...document.fonts].some((face) => face.family === family)) continue;
      const bytes = decode(url.slice(url.indexOf(",") + 1));
      document.fonts.add(new FontFace(family, bytes, { weight }));
    }
  }
}

export function preparePage() {
  // Match the saved theme before first paint, even if the storage API is blocked.

  const root = document.documentElement;
  root.dataset.js = "";
  // Safari can exclude its toolbars even from the large viewport.
  if (CSS.supports("-webkit-touch-callout", "none")) {
    const portrait = matchMedia(
      "(pointer: coarse) and (orientation: portrait) and (max-width: 500px) and (display-mode: browser)"
    );
    const fit = () => {
      if (portrait.matches) root.style.setProperty("--screen-height", screen.height + "px");
      else root.style.removeProperty("--screen-height");
    };
    fit();
    portrait.addEventListener("change", fit);
    window.addEventListener("pageshow", fit);
  }
  if (
    (performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined)
      ?.type === "reload"
  )
    root.dataset.reload = "";
  window.addEventListener("pagereveal", (event) => {
    if ((event as PageRevealEvent).viewTransition) root.dataset.navigation = "";
  });
  let theme;
  try {
    theme = localStorage.getItem("theme");
  } catch {}
  document.documentElement.dataset.theme =
    theme === "light" || theme === "dark"
      ? theme
      : matchMedia("(prefers-color-scheme: dark)").matches
        ? "dark"
        : "light";
}

export function loadScene(
  swatches: Record<string, string[]>,
  cover: boolean,
  rendererURL?: string
) {
  // Discover the actual negative and mask before the landscape module
  // finishes downloading. The preview and toolbar use this same id.
  if (!document.querySelector(".land[data-persisted]")) {
    const root = document.documentElement;
    let stored;
    try {
      stored = sessionStorage.getItem("reading-scene");
    } catch {}
    const saved = cover
      ? (new URLSearchParams(location.search).get("scene") ?? history.state?.scene ?? stored)
      : stored;
    const id = typeof saved === "string" && Object.hasOwn(swatches, saved) ? saved : "cottage";
    root.dataset.scene = id;
    if (cover) {
      root.style.setProperty("--scene-green", swatches[id][0]);
      root.style.setProperty("--scene-key", swatches[id][1]);
    }
    if (!matchMedia("(forced-colors: active), print").matches) {
      // Start the actual module worker, in parallel with the page modules.
      // A preload can be fetched again in a separate worker context.
      if (
        rendererURL &&
        typeof Worker !== "undefined" &&
        typeof createImageBitmap === "function" &&
        typeof OffscreenCanvas !== "undefined" &&
        "transferToImageBitmap" in OffscreenCanvas.prototype
      ) {
        try {
          const worker = new Worker(rendererURL, { type: "module" });
          window.landscapeWorker = worker;
          worker.onerror = (error) => {
            error.preventDefault();
            worker.terminate();
            window.landscapeWorker = undefined;
          };
        } catch {
          // The landscape module has an incremental main-thread fallback.
        }
      }
      // Reloads usually have an exact IndexedDB print. Give it a chance
      // to arrive before asking for the same photograph and mask again.
      if (root.hasAttribute("data-reload") && "indexedDB" in window) return;
      // Reuse these exact requests. Some engines download a fetch
      // preload a second time when the module requests the same URL.
      const pair = Promise.all([
        fetch("/photos/" + id + "-small.webp", { priority: "low" }),
        fetch("/scenes/" + id + ".png", { priority: "low" }),
      ]);
      window.landscapeRequest = { id, pair };
      pair.catch(() => {}); // The module handles a failed or unavailable network.
    }
  }
}

export function restoreScroll() {
  // Some engines restore before the new document is tall enough. Apply
  // the last offset only to a reload of this path. Keep query strings and fragments out of storage.

  const key = "reload-position";
  window.addEventListener("pagehide", () => {
    try {
      sessionStorage.setItem(key, JSON.stringify([location.pathname, scrollY]));
    } catch {}
  });
  if (!document.documentElement.hasAttribute("data-reload")) return;
  try {
    const [path, y] = JSON.parse(sessionStorage.getItem(key) || "[]");
    sessionStorage.removeItem(key);
    if (path !== location.pathname || !Number.isFinite(y)) return;
    history.scrollRestoration = "manual";
    window.scrollTo(0, y);
    // A fragment can otherwise scroll a second time when images finish.
    let target: HTMLElement | null = null;
    try {
      if (location.hash)
        target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    } catch {
      // A malformed fragment must still release manual scroll restoration.
    }
    if (target) target.style.scrollMarginTop = target.getBoundingClientRect().top + "px";
    const finish = () => {
      history.scrollRestoration = "auto";
      target?.style.removeProperty("scroll-margin-top");
    };
    window.addEventListener(
      "pageshow",
      () =>
        requestAnimationFrame(() => {
          // WebKit can align the fragment during the first frame after pageshow.
          if (target) requestAnimationFrame(finish);
          else finish();
        }),
      { once: true }
    );
  } catch {}
}

export function selectFrame() {
  // Restore the selected landscape before the toolbar initializes.

  if (document.querySelector(".land[data-persisted]")) return;
  const previous = document.documentElement.dataset.scene;
  const frames = [...document.querySelectorAll<HTMLElement>(".frame")];
  const frame = frames.find((el) => el.dataset.place === previous) ?? frames[0];
  frame.setAttribute("role", "button");
  frame.setAttribute("aria-pressed", "true");
  // The last frame can be offscreen on short phones. Set the same
  // scroll position as the toolbar before waiting for its module.
  const rail = frame.parentElement!;
  if (rail.scrollWidth > rail.clientWidth) {
    rail.scrollLeft = frame.offsetLeft - (rail.offsetWidth - frame.offsetWidth) / 2;
    rail.toggleAttribute("data-before", rail.scrollLeft > 1);
    rail.toggleAttribute("data-after", rail.scrollWidth - rail.clientWidth - rail.scrollLeft > 1);
  }
}

export function enableAlbum() {
  // Reserve the single-frame stage before the first image is parsed.
  document.body.classList.add("enhanced");
}

export function preloadPhoto(frames: [string, string][]) {
  // The fragment never reaches the server. Let the browser fetch just the
  // selected image while it is still parsing the fonts and thumbnail rail.
  let frame = frames[0];
  if (location.hash) {
    try {
      const hash = decodeURIComponent(location.hash.slice(1));
      frame = frames.find(([id]) => id === hash) ?? frame;
    } catch {
      // Unknown or malformed fragments open the first photo.
    }
  }
  // WebKit can repeat a link preload when the lazy <img> becomes eager.
  const image = new Image();
  image.fetchPriority = "high";
  image.src = frame[1];
}

export function loadPhoto() {
  // :target may not be set until after the first paint. Start only the linked photo.

  const album = document.querySelector(".album")!;
  let target;
  try {
    if (location.hash) target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
  } catch {
    // Match AlbumCursor's first-frame fallback for a malformed fragment.
  }
  const frame = target?.parentElement === album ? target : album.firstElementChild!;
  frame.classList.add("initial");
  // Avoid a focus ring around the entire photograph on a direct link.
  // Gallery keyboard navigation restores focusability when it needs a fallback.
  if (frame === target) frame.removeAttribute("tabindex");
  const image = frame.querySelector("img")!;
  image.fetchPriority = "high";
  image.loading = "eager";
}

export function reserveTrail(sizes: [string, number, number][]) {
  // Reserve the selected trail before even the first row is parsed.
  try {
    const scene = sessionStorage.getItem("reading-scene");
    const selected = sizes.find(([id]) => id === scene);
    if (selected && selected !== sizes[0]) {
      const [surface, w, h] = selected;
      const bar = document.querySelector<HTMLElement>(".way")!;
      bar.dataset.surface = surface;
      bar.style.setProperty("--trail-ratio", String(w / h));
      bar.style.setProperty("--trail-width", w + "px");
    }
  } catch {
    // The cottage works without storage.
  }
}

export function loadTrail() {
  const scene = document.querySelector<HTMLElement>(".way")!.dataset.surface;
  if (scene)
    (document.currentScript!.previousElementSibling as HTMLImageElement).src =
      "/writing/trail-" + scene + ".webp";
}
