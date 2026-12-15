import type { Previous } from "./types.ts";
import { clamp, phase, mix, rand, draw, smooth } from "./math.ts";

// Keep the exact rounded boundaries of each mark, including the clipped
// last row and column. Its pixels all share one start time.
function boundaries(length: number, step: number) {
  const edges = [];
  for (let i = 0; Math.round(i * step) < length; i++) edges.push(Math.round(i * step));
  edges.push(length);
  return Uint32Array.from(edges);
}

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
  const xs = boundaries(w, dx);
  const ys = boundaries(h, dy);
  const columns = xs.length - 1;
  const times = new Uint8Array(columns * (ys.length - 1));
  for (let j = 0; j < ys.length - 1; j++) {
    const y = (ys[j] + ys[j + 1]) >> 1;
    const level = height * (1 - (y + 0.5) / h);
    for (let i = 0; i < columns; i++) {
      const x = (xs[i] + xs[i + 1]) >> 1;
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
      times[j * columns + i] = Math.round(onset * 255);
    }
  }
  return { xs, ys, times };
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
  const { xs, ys, times } = exchangeTimes(old, target, w, h, height, sheetDelay, across, a, b, W);
  const fade = Float32Array.from({ length: 41 }, (_, i) => smooth(i / 40));
  img.set(a);
  let previous = -21;
  function paintMark(x0: number, x1: number, y0: number, y1: number, age: number) {
    const t = age > 20 ? 1 : fade[age + 20];
    for (let y = y0; y < y1; y++) {
      const end = y * w + x1;
      let n = y * w + x0;
      if (age > 20) {
        for (; n < end; n++) img[n] = b[n];
        continue;
      }
      // Preserve partially covered edge pixels against transparent paper.
      for (; n < end; n++) {
        const va = a[n],
          vb = b[n];
        if (va === vb) continue;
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
    }
  }

  function paint(elapsed: number) {
    // Keep settled ink in the buffer. A skipped frame can leap over a
    // mark's entire fade, so always write its last colour once.
    const now = Math.round(elapsed * 255);
    let mark = 0;
    for (let row = 0; row < ys.length - 1; row++) {
      const first = ys[row],
        last = ys[row + 1];
      for (let col = 0; col < xs.length - 1; col++) {
        const start = times[mark++];
        const age = now - start;
        if (age < -20 || (age > 20 && previous - start > 20)) continue;
        paintMark(xs[col], xs[col + 1], first, last, age);
      }
    }
    previous = now;
    ctx.putImageData(pixels, 0, 0);
    return ctx.canvas;
  }
  return { timing: { target, across, sheetDelay, height, w, h, xs, ys, times }, paint };
}
