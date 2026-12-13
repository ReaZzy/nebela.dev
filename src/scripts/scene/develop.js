import { writeCachedLand } from "./cache.js";
import { composition } from "./frame.js";
import { draw } from "./math.js";
import { inkRows, paperScreen } from "./print.js";
import { skyImpression } from "./sky.js";
import { skyPalette } from "./palette.js";
import { cloudStamp } from "./texture.js";
import { weather } from "./weather.js";
import { dissolve } from "./exchange.js";

// No DOM reads here. Both renderers use exactly the same projection, pixel
// density, palettes, grain and timing. Only the fallback yields between batches.
export function* develop(input) {
  const { cfg, altitude, dpr, dark, opening, previous, dir, fxHeight, density } = input;
  const frame = composition(input);
  const { W, H } = frame;
  const { pixels, ...ink } = input.cached || (yield* inkRows(frame, cfg, dark, dpr));
  const skyPixels = input.cached
    ? null
    : yield* skyImpression(cfg, frame, altitude, skyPalette[cfg.id], dark);
  const sky = skyPixels && draw(skyPixels.width, skyPixels.height, false);
  sky?.putImageData(skyPixels, 0, 0);
  const screen = opening ? yield* paperScreen(ink.print, W, H, dark) : null;
  yield;
  let turn = previous && dissolve(previous, ink, W, H, dir, dpr);
  const overlay = turn?.paint(0);
  yield;
  const air = draw(Math.floor(W * density), Math.floor(fxHeight * density), false);
  air.setTransform(density, 0, 0, density, 0, density * (fxHeight - H));
  air.lineCap = air.lineJoin = "round";
  const highlights = { taps: input.cached?.taps };
  const animate = weather(frame, cfg.id, air, fxHeight - H, dark, highlights);
  const chimney = input.chimney ? cloudStamp(15, 0xacc4b9) : null;
  if (!opening && typeof document === "undefined") animate(input.time, 1);
  const { width, height } = input.matte ?? input.pic;
  const size = { width, height };
  if (input.cacheKey) {
    // The paint pass already produced these pixels. Reuse them directly,
    // keeping only copies of the paths that transfer to the actor.
    writeCachedLand(input.cacheKey, {
      print: pixels,
      sky: skyPixels,
      edge: ink.edge.slice(),
      feet: ink.feet.slice(),
      size,
      taps: highlights.taps,
    });
  }
  return {
    ...ink,
    taps: highlights.taps,
    chimney,
    size,
    sky: sky?.canvas,
    screen,
    overlay,
    timing: turn?.timing,
    air: air.canvas,
    paint(layer, time, alpha) {
      if (layer === "overlay") return turn.paint(time);
      turn = null;
      animate(time, alpha);
      return air.canvas;
    },
  };
}

async function decode(blob) {
  const image = new Image();
  image.src = URL.createObjectURL(blob);
  try {
    await image.decode();
    return image;
  } finally {
    URL.revokeObjectURL(image.src);
  }
}

// Do not make a first impression wait for a whole refresh interval between
// batches, even on a browser without a usable canvas worker.
function yieldTask() {
  if (globalThis.scheduler?.yield) return globalThis.scheduler.yield();
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      port2.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

export async function localPrint(input, current) {
  if (!input.cached) {
    const [pic, matte] = await Promise.all([decode(input.pic), decode(input.matte)]);
    input = { ...input, pic, matte };
  }
  const job = develop(input);
  const budget = input.morph ? 4 : 5;
  let start = performance.now();
  while (current()) {
    const next = job.next();
    if (next.done) return next.value;
    if (performance.now() - start < budget) continue;
    // Keep input and animation frames responsive without worker support.
    // oxlint-disable-next-line no-await-in-loop
    await (input.first ? yieldTask() : new Promise(requestAnimationFrame));
    start = performance.now();
  }
}
