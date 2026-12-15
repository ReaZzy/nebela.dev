import type {
  WorkerResponse,
  Sources,
  Size,
  Layers,
  RequestData,
  Job,
  Reply,
  Live,
  Finished,
} from "./types.ts";
import { canPersist, readCachedLand } from "./cache.ts";
import { places } from "../../content/terrain";

// Keep only finished, static layers. A return trip reuses the print and sky
// while the walking, weather and direction of the dissolve all start live.
const prints = new Map<string, { pixels: number; layers: Layers<HTMLCanvasElement> }>();
const pixelBudget = 10_400_000;
let storedPixels = 0;
function remember(key: string, { print, edge, feet, sky, size, taps }: Layers<HTMLCanvasElement>) {
  // Each highlight sample uses the same four bytes as one RGBA pixel.
  const pixels = print.width * print.height + sky.width * sky.height + (taps?.length || 0);
  if (pixels > pixelBudget || prints.has(key)) return;
  while (prints.size >= places.length || storedPixels + pixels > pixelBudget) {
    const [oldKey, old] = prints.entries().next().value!;
    storedPixels -= old.pixels;
    prints.delete(oldKey);
  }
  prints.set(key, { pixels, layers: { print, edge, feet, sky, size, taps } });
  storedPixels += pixels;
}

declare global {
  interface Window {
    landscapeWorker?: Worker;
  }
}

// Adopt the worker started in the head. A retired worker can serve the
// next turn once it has released its old pixel buffers.
let spare = window.landscapeWorker;
delete window.landscapeWorker;
let supported = !!spare;
function workerFailed(error: ErrorEvent) {
  error.preventDefault();
  spare?.terminate();
  spare = undefined;
  supported = false;
}
if (spare) spare.onerror = workerFailed;

export function warmRenderer() {
  if (!supported || spare) return;
  try {
    const worker = new Worker(new URL("./renderer.worker.ts", import.meta.url), { type: "module" });
    spare = worker;
    worker.onerror = workerFailed;
  } catch {
    // Module workers may be unavailable or blocked by the site's policy.
    supported = false;
  }
}

function surface({ width, height }: Size) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

function present(canvas: HTMLCanvasElement, image: ImageBitmap) {
  const renderer = canvas.getContext("bitmaprenderer");
  if (renderer) renderer.transferFromImageBitmap(image);
  else {
    const ctx = canvas.getContext("2d")!;
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(image, 0, 0);
    image.close();
  }
}

function layer(image: ImageBitmap) {
  const canvas = surface(image);
  present(canvas, image);
  return canvas;
}

function liveLayers(
  worker: Worker,
  { print, sky, overlay, still, prime, ...data }: Reply,
  retry: () => void
): Live {
  const air = surface(still || prime!);
  let busy = !!prime;
  let destination: HTMLCanvasElement | undefined;
  let failed = false;
  worker.onmessage = ({ data: { image } }: MessageEvent<{ image: ImageBitmap }>) => {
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
    paint(name: "air" | "overlay", time: number, alpha = 1, paused = false) {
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

function remotePrint(worker: Worker, input: Job, signal: AbortSignal, retry: () => void) {
  return new Promise<Live | undefined>((resolve, reject) => {
    const cancel = () => {
      worker.terminate();
      resolve(undefined);
    };
    signal.addEventListener("abort", cancel, { once: true });
    const fail = (error: unknown) => {
      signal.removeEventListener("abort", cancel);
      worker.terminate();
      reject(error);
    };
    worker.onerror = (error) => {
      error.preventDefault();
      fail(error);
    };
    worker.onmessage = ({ data }: MessageEvent<WorkerResponse>) => {
      if ("error" in data) return fail(data.error);
      // A final frame from a previous scene can already be in transit.
      if ("image" in data) return data.image.close();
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
        const images = [from, to].filter((image) => !!image);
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

async function developLayers(input: Job, signal: AbortSignal, retry: () => void) {
  warmRenderer();
  if (supported) {
    const worker = spare;
    spare = undefined;
    try {
      return await remotePrint(worker!, input, signal, retry);
    } catch {
      // WebKit can cancel an image decode just before pagehide. Allow
      // the outgoing page to cancel this job before importing the fallback.
      await new Promise(requestAnimationFrame);
      if (signal.aborted) return;
      supported = false;
    }
  }
  const { localPrint } = await import("./develop.ts");
  return localPrint(input, () => !signal.aborted);
}

export async function renderPrint(
  { sources, ...request }: RequestData & { sources: Sources },
  signal: AbortSignal,
  retry: () => void,
  onLookup: (download: ReturnType<Sources> | null) => void
) {
  let input: Job;
  const { cfg, W, altitude, dpr, field, crop, dark, fxHeight } = request;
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
    // A hit bypasses decoding the originals. The opening and weather stay live.
    const reloading = request.first && document.documentElement.hasAttribute("data-reload");
    cached = await readCachedLand(key, layer, sources, reloading, signal);
    if (signal.aborted) return;
    if (cached) remember(key, cached);
  }
  if (cached) {
    if (request.first) onLookup(null);
    const { print, edge, size, taps } = cached;
    input = {
      ...request,
      pic: size,
      cached: request.previous || request.opening ? { print, edge, taps } : { taps },
    };
  } else {
    const download = sources();
    if (request.first) onLookup(download);
    const [pic, matte] = await download;
    if (signal.aborted) return;
    input = { ...request, pic, matte, cacheKey: canPersist ? key : undefined };
  }
  const result = await developLayers(input, signal, retry);
  if (result && !signal.aborted) {
    if (cached) Object.assign(result, cached);
    else remember(key, result as Finished);
  }
  return result as Finished | undefined;
}
