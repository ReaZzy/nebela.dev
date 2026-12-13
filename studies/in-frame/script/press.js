const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
// Spend resolution on the lettering. The layers behind it can be much
// smaller on a phone, especially those redrawn for every frame.
const saveData = !!navigator.connection?.saveData;
const modest =
  saveData ||
  (navigator.deviceMemory || 8) <= 4 ||
  (navigator.hardwareConcurrency || 8) <= 4 ||
  matchMedia("(pointer:coarse)").matches;
function draw(internalW, internalH, readPixels = true) {
  const el = document.createElement("canvas");
  el.width = internalW;
  el.height = internalH;
  return el.getContext("2d", { willReadFrequently: readPixels });
}
const mix = (a, b, t) => a + (b - a) * t,
  smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
const phase = (v, a, b) => smooth((v - a) / (b - a)),
  beat = (v, a, b, c, d) => phase(v, a, b) * (1 - phase(v, c, d));
function interp(r, x) {
  if (x <= r[0][0]) return r[0][1];
  if (x >= r.at(-1)[0]) return r.at(-1)[1];
  let low = 0,
    high = r.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (r[mid][0] < x) low = mid;
    else high = mid;
  }
  const [a, b] = r[low],
    [c, d] = r[high];
  return mix(b, d, (x - a) / (c - a));
}

// Both appearances of the programmer use the same pace. A sentence
// break lasts longer than the small pause between words.
function keyDelay(letter, index) {
  if (letter === " ") return 0.174;
  if (/[.,!?—]/.test(letter)) return 0.294;
  return 0.086 + 0.032 * Math.sin(1.7 * index) + 0.012 * Math.cos(0.83 * index);
}

// The routes and weather are drawn in 2000 × 1333 reference coordinates.
// Return to native pixels exactly once, including for the 1616 × 1080 glacier.
// A single scale maps *both* axes. Outside the negative the sheet is transparent.
function project(cfg, pic, W, H, x0, span, bottom) {
  const scale = pic.naturalWidth / 2000;
  const sw = span * scale,
    sh = (sw * H) / W;
  const sx = x0 * scale,
    sy = (bottom * pic.naturalHeight) / 1333 - sh;
  const dx = W / span,
    dy = (dx * (2000 * pic.naturalHeight)) / (1333 * pic.naturalWidth);
  const toX = (v) => (v - x0) * dx;
  const toY = (v) => H + (v - bottom) * dy;
  const fromX = (x) => x / dx + x0;
  const fromY = (y) => (y - H) / dy + bottom;
  return {
    pic,
    matte: document.getElementById("cut-" + cfg.id),
    W,
    H,
    sx,
    sy,
    sw,
    sh,
    toX,
    toY,
    fromX,
    fromY,
    left: Math.max(0, toX(0)),
    right: Math.min(W, toX(2000)),
  };
}

// Keep cameras and laptops on the shore. In the lake photograph this is
// the far bank above the waterline, on the coast it is the low rock shelf.
function bankPosition(cfg, view) {
  if (cfg.id === "cliff") return Math.round(view.toX(1112));
  if (cfg.id === "water") return Math.round(view.toX(721));
  return null;
}

// Full photographs are only needed by the gallery. The compact print and
// its aligned mask travel together on demand, even in an offline file: tab.
// Pin photos to the script directory as the address bar moves between views.
const assetRoot = new URL(".", document.currentScript?.src || document.baseURI);
const loadingPlates = new WeakMap();
const smallPrint = saveData || matchMedia("(max-width: 540px)").matches;
async function decodeLayer(image) {
  // Firefox can resolve decode() against the previous 1px placeholder.
  // Wait for the new request to be current before asking for its pixels.
  if (!image.complete) {
    await new Promise((resolve) => {
      function finish() {
        image.removeEventListener("load", finish);
        image.removeEventListener("error", finish);
        resolve();
      }
      image.addEventListener("load", finish);
      image.addEventListener("error", finish);
    });
  }
  if (image.naturalWidth < 2) throw new Error("Missing photograph or landscape selection");
  await image.decode();
}
async function loadPlate(photo, path, priority) {
  const mask = document.getElementById("cut-" + photo.id.slice(1));
  if (location.protocol === "file:") {
    await new Promise((resolve, reject) => {
      const tag = document.createElement("script");
      tag.src = path + ".js";
      tag.fetchPriority = priority;
      tag.onload = () => {
        tag.remove();
        resolve();
      };
      tag.onerror = () => {
        tag.remove();
        reject();
      };
      document.head.append(tag);
    });
  } else {
    photo.fetchPriority = mask.fetchPriority = priority;
    photo.src = path + ".webp";
    mask.src = path + ".png";
  }
  await Promise.all([decodeLayer(photo), decodeLayer(mask)]);
  delete photo.dataset.plate;
}
function requestPlate(photo, ready, priority = "high", failed) {
  if (!photo.dataset.plate) return false;
  const path = new URL(photo.dataset.plate, assetRoot).href;
  let task = loadingPlates.get(photo);
  if (!task) {
    task = loadPlate(photo, path + (smallPrint ? "-small" : ""), priority);
    loadingPlates.set(photo, task);
  }
  task.then(ready, () => {
    loadingPlates.delete(photo);
    failed?.();
  });
  return true;
}
