import type { Previous } from "./types.ts";
import { clamp, phase, mix, rand, draw, smooth } from "./math.ts";
// Develop a whole character at a time. Ink at the lip of an ascending
// ridge sets from the foot up. A receding peak clears in the other direction.
// Every mark keeps the very same coordinates in both exposures.
function exchangeTimes(
  old: Previous,
  target: Float32Array,
  w: number,
  h: number,
  height: number,
  sheetDelay: Float32Array,
  across: number,
  a: Uint32Array,
  b: Uint32Array,
  W: number
) {
  const size = clamp(W * 0.0057, 4.35, 6.12);
  const dx = Math.max(1, (size * 0.602 * w) / W);
  const dy = Math.max(1, (size * 1.04 * h) / height);
  const row = new Uint8Array(w);
  const times = new Uint8Array(w * h);
  for (let j = 0; Math.round(j * dy) < h; j++) {
    const y0 = Math.round(j * dy),
      y1 = Math.min(h, Math.round((j + 1) * dy));
    const y = (y0 + y1) >> 1;
    const level = height * (1 - (y + 0.5) / h);
    for (let i = 0; Math.round(i * dx) < w; i++) {
      const lo = Math.round(i * dx),
        hi = Math.min(w, Math.round((i + 1) * dx));
      const x = (lo + hi) >> 1;
      const col = Math.floor((x * W) / w);
      const n = y * w + x;
      const before = old.edge[col],
        after = target[col];
      const gap = after - before,
        low = Math.min(before, after);
      const climb = phase(Math.abs(gap), 12, 97) * phase(level, low - 68, low + 12);
      const turn = gap ? clamp((level - before) / gap) : 0.5;
      const depth = 1 - clamp(level / Math.max(1, low));
      const ink = b[n] || a[n];
      const light = ((ink >>> 8) & 255) / 255;
      const shade = (ink === b[n] ? 1 : -1) * (0.5 - light);
      const phaseAtMark = mix(0.37 + 0.39 * depth, 0.14 + 0.72 * turn, climb);
      const onset =
        sheetDelay[col] +
        (1 - across) * clamp(phaseAtMark + 0.19 * shade + 0.13 * (rand(n) - 0.5), 0.1, 0.9);
      row.fill(Math.round(onset * 255), lo, hi);
    }
    for (let line = y0; line < y1; line++) times.set(row, line * w);
  }
  return times;
}

// This canvas keeps the original fixed ink coordinates throughout the turn.
export function dissolve(
  old: Previous,
  ink: { print: CanvasImageSource; edge: Float32Array },
  W: number,
  H: number,
  dir: number,
  dpr: number
) {
  const height = Math.max(old.H, H);
  // Only the moving dissolve uses a lighter buffer. Its final frame is
  // replaced with the full-resolution ink canvas.
  const density = Math.min(dpr, 1.5, Math.sqrt(620000 / (W * height)));
  const w = Math.ceil(W * density),
    h = Math.ceil(height * density);
  const ctx = draw(w, h);
  const plane = (print: CanvasImageSource, size: number) => {
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(print, 0, h - (size * h) / height, w, (size * h) / height);
    return new Uint32Array(ctx.getImageData(0, 0, w, h).data.buffer);
  };
  const b = plane(ink.print, H),
    a = plane(old.print, old.H);
  const pixels = ctx.createImageData(w, h);
  const img = new Uint32Array(pixels.data.buffer);
  const target = Float32Array.from(ink.edge, (y) => H - y);

  const sizing = old.origin !== undefined;
  const from = old.origin ?? 0;
  const distance = Math.max(from, 1 - from);
  const across = sizing ? 0.22 : 0.32;
  const sheetDelay = Float32Array.from(
    { length: W },
    (_, x) => across * (sizing ? Math.abs(x / W - from) / distance : dir > 0 ? 1 - x / W : x / W)
  );
  const onset = exchangeTimes(old, target, w, h, height, sheetDelay, across, a, b, W);
  const fade = Float32Array.from({ length: 41 }, (_, i) => smooth(i / 40));
  img.set(a);
  function paint(elapsed: number) {
    // Only a narrow range of marks is wet at once. Preserve the colour
    // of partially covered edge pixels against transparent paper.
    const now = Math.round(elapsed * 255);
    for (let n = 0; n < img.length; n++) {
      const age = now - onset[n];
      if (age < -20) continue;
      if (age > 20) {
        img[n] = b[n];
        continue;
      }
      const t = fade[age + 20];
      const va = a[n],
        vb = b[n];
      const front = (vb >>> 24) * t,
        back = (va >>> 24) * (1 - t);
      const alpha = front + back;
      if (!alpha) {
        img[n] = 0;
        continue;
      }
      const weight = front / alpha;
      const r = mix(va & 255, vb & 255, weight);
      const g = mix((va >>> 8) & 255, (vb >>> 8) & 255, weight);
      const blue = mix((va >>> 16) & 255, (vb >>> 16) & 255, weight);
      img[n] = r | 0 | (g << 8) | (blue << 16) | (alpha << 24);
    }
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas;
  }
  return { timing: { target, across, sheetDelay, height, w, h, onset }, paint };
}
