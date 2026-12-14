import type { Job, Decoded, Live } from "./types.ts";
import { writeCachedLand } from "./cache.ts";
import { composition } from "./frame.ts";
import { draw } from "./math.ts";
import { inkRows, paperScreen } from "./print.ts";
import { skyImpression } from "./sky.ts";
import { skyPalette } from "./palette.ts";
import { cloudStamp } from "./texture.ts";
import { weather } from "./weather.ts";
import { dissolve } from "./exchange.ts";

// No DOM reads here. Both renderers use exactly the same projection, pixel
// density, palettes, grain and timing. Only the fallback yields between batches.
export function* develop(input: Decoded) {
  const { cfg, altitude, dpr, dark, opening, previous, dir, fxHeight, density } = input;
  const frame = composition(input);
  const { W, H } = frame;
  const fresh = input.cached ? undefined : yield* inkRows(frame, cfg, dark, dpr);
  const ink = input.cached ?? fresh!;
  const skyPixels = input.cached
    ? null
    : yield* skyImpression(cfg, frame, altitude, skyPalette[cfg.id], dark);
  const sky = skyPixels && draw(skyPixels.width, skyPixels.height, false);
  sky?.putImageData(skyPixels!, 0, 0);
  const screen = opening ? yield* paperScreen(ink.print!, W, H, dark) : null;
  yield;
  let turn = previous && dissolve(previous, { print: ink.print!, edge: ink.edge! }, W, H, dir, dpr);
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
  if (input.cacheKey && fresh && skyPixels) {
    // The paint pass already produced these pixels. Reuse them directly,
    // keeping only copies of the paths that transfer to the actor.
    writeCachedLand(input.cacheKey, {
      print: fresh.pixels,
      sky: skyPixels,
      edge: fresh.edge.slice(),
      feet: fresh.feet.slice(),
      size,
      taps: highlights.taps,
    });
  }
  return {
    print: ink.print,
    edge: ink.edge,
    feet: fresh?.feet,
    taps: highlights.taps,
    chimney,
    size,
    sky: sky?.canvas,
    screen,
    overlay,
    timing: turn?.timing,
    air: air.canvas,
    paint(layer: "air" | "overlay", time: number, alpha = 1) {
      if (layer === "overlay") return turn!.paint(time);
      turn = null;
      animate(time, alpha);
      return air.canvas;
    },
  };
}

async function decode(blob: Blob) {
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
  return new Promise<void>((resolve) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = () => {
      port1.close();
      port2.close();
      resolve();
    };
    port2.postMessage(null);
  });
}

export async function localPrint(input: Job, current: () => boolean) {
  if (!input.cached) {
    const [pic, matte] = await Promise.all([decode(input.pic), decode(input.matte)]);
    return run({ ...input, pic, matte }, current);
  }
  return run(input, current);
}
async function run(input: Decoded, current: () => boolean) {
  const job = develop(input);
  const budget = input.morph ? 4 : 5;
  let start = performance.now();
  while (current()) {
    const next = job.next();
    if (next.done) return next.value as Live;
    if (performance.now() - start < budget) continue;
    // Keep input and animation frames responsive without worker support.
    // oxlint-disable-next-line no-await-in-loop
    await (input.first ? yieldTask() : new Promise(requestAnimationFrame));
    start = performance.now();
  }
}
