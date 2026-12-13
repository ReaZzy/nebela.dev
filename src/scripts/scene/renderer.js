import { canPersist, readCachedLand } from "./cache.js";
import { places } from "../../content/terrain";

// Keep only finished, static layers. A return trip reuses the print and sky
// while the walking, weather and direction of the dissolve all start live.
const prints = new Map();
const pixelBudget = 10_400_000;
let storedPixels = 0;
function remember(key, { print, edge, feet, sky, size, taps }) {
  // Each highlight sample uses the same four bytes as one RGBA pixel.
  const pixels = print.width * print.height + sky.width * sky.height + (taps?.length || 0);
  if (pixels > pixelBudget || prints.has(key)) return;
  while (prints.size >= places.length || storedPixels + pixels > pixelBudget) {
    const [oldKey, old] = prints.entries().next().value;
    storedPixels -= old.pixels;
    prints.delete(oldKey);
  }
  prints.set(key, { pixels, layers: { print, edge, feet, sky, size, taps } });
  storedPixels += pixels;
}

// Develop the next scene while the current one is still moving. A retired
// worker can serve the next turn once it has released its old pixel buffers.
let spare;
let supported =
  typeof Worker !== "undefined" &&
  typeof createImageBitmap === "function" &&
  typeof OffscreenCanvas !== "undefined" &&
  "transferToImageBitmap" in OffscreenCanvas.prototype;

export function warmRenderer() {
  if (!supported || spare) return;
  try {
    const worker = new Worker(new URL("./renderer.worker.js", import.meta.url), { type: "module" });
    spare = worker;
    worker.onerror = (error) => {
      error.preventDefault();
      worker.terminate();
      spare = undefined;
      supported = false;
    };
  } catch {
    // Module workers may be unavailable or blocked by the site's policy.
    supported = false;
  }
}

function surface({ width, height }) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function present(canvas, image) {
  const renderer = canvas.getContext("bitmaprenderer");
  if (renderer) renderer.transferFromImageBitmap(image);
  else {
    const ctx = canvas.getContext("2d");
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(image, 0, 0);
    image.close();
  }
}

function layer(image) {
  const canvas = surface(image);
  present(canvas, image);
  return canvas;
}

function liveLayers(worker, { print, sky, overlay, still, prime, ...data }, retry) {
  const air = surface(still || prime);
  let busy = !!prime;
  let destination;
  let failed = false;
  worker.onmessage = ({ data: { image } }) => {
    if (prime && !destination) still = image;
    else if (destination?.isConnected) present(destination, image);
    else image.close();
    prime = undefined;
    destination = undefined;
    busy = false;
  };
  if (prime) worker.postMessage({ layer: "air", time: prime.time, alpha: 1 });
  worker.onerror = (error) => {
    error.preventDefault();
    supported = false;
    failed = true;
    worker.terminate();
    retry();
  };
  return {
    ...data,
    air,
    print: print && layer(print),
    sky: sky && layer(sky),
    overlay: overlay && layer(overlay),
    paint(name, time, alpha, paused) {
      // Discard any late live frame on Pause. If the opening was paused
      // immediately, display the full-opacity still as soon as it arrives.
      if (paused) {
        destination = prime ? air : undefined;
        if (still) present(air, still);
        still = undefined;
        return;
      }
      if (still && alpha === 1) {
        still.close();
        still = undefined;
      }
      // Never queue a backlog of frames behind a busy rasterizer.
      if (busy || failed) return;
      busy = true;
      destination = this[name];
      worker.postMessage({ layer: name, time, alpha });
    },
    dispose() {
      still?.close();
      destination = undefined;
      worker.onmessage = worker.onerror = null;
      if (!supported) return worker.terminate();
      worker.postMessage({ release: true });
      spare?.terminate();
      spare = worker;
    },
  };
}

function remotePrint(worker, input, signal, retry) {
  return new Promise((resolve, reject) => {
    const cancel = () => {
      worker.terminate();
      resolve();
    };
    signal.addEventListener("abort", cancel, { once: true });
    const fail = (error) => {
      signal.removeEventListener("abort", cancel);
      worker.terminate();
      reject(error);
    };
    worker.onerror = (error) => {
      error.preventDefault();
      fail(error);
    };
    worker.onmessage = ({ data }) => {
      if (data.error) return fail(data.error);
      // A final frame from a previous scene can already be in transit.
      if (data.image) return data.image.close();
      signal.removeEventListener("abort", cancel);
      try {
        resolve(liveLayers(worker, data, retry));
      } catch (error) {
        fail(error);
      }
    };
    const { previous, cached } = input;
    // Blobs are immutable. Let the worker decode them directly so a turn
    // doesn't copy two full-resolution RGB buffers on the main thread.
    if (!previous && !cached?.print) {
      worker.postMessage(input);
      return;
    }
    // A cached reload needs the same halftone opening as a freshly
    // generated print. A dissolve may also need the outgoing endpoint.
    Promise.all([
      previous && createImageBitmap(previous.print),
      cached?.print && createImageBitmap(cached.print),
    ])
      .then(([from, to]) => {
        const images = [from, to].filter(Boolean);
        if (signal.aborted) return images.forEach((image) => image.close());
        worker.postMessage(
          {
            ...input,
            previous: previous && { ...previous, print: from },
            cached: cached && { ...cached, print: to },
          },
          images
        );
      })
      .catch(fail);
  });
}

async function developLayers(input, signal, retry) {
  warmRenderer();
  if (supported) {
    const worker = spare;
    spare = undefined;
    try {
      return await remotePrint(worker, input, signal, retry);
    } catch {
      if (signal.aborted) return;
      supported = false;
    }
  }
  const { localPrint } = await import("./develop.js");
  return localPrint(input, () => !signal.aborted);
}

export async function renderPrint({ sources, ...input }, signal, retry) {
  const { cfg, W, altitude, dpr, field, crop, dark, fxHeight } = input;
  const key = JSON.stringify([
    cfg.id,
    W,
    altitude,
    dpr,
    field,
    crop,
    dark,
    fxHeight,
    navigator.hardwareConcurrency <= 4,
  ]);
  let cached = prints.get(key)?.layers;
  if (!cached) {
    // Look up the finished scene while the original assets are in flight.
    // The animation and live weather always start afresh.
    cached = await readCachedLand(key, layer, sources);
    if (signal.aborted) return;
    if (cached) remember(key, cached);
  }
  if (cached) {
    const { print, edge, size, taps } = cached;
    input.pic = size;
    input.cached = input.previous || input.opening ? { print, edge, taps } : { taps };
  } else {
    [input.pic, input.matte] = await sources;
    if (signal.aborted) return;
    if (canPersist) input.cacheKey = key;
  }
  const result = await developLayers(input, signal, retry);
  if (result && !signal.aborted) {
    if (cached) Object.assign(result, cached);
    else remember(key, result);
  }
  return result;
}
