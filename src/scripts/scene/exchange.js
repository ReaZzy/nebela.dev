import { clamp, phase, mix, rand } from "./math.js";
import { W } from "./engine.js";
// Develop a whole character at a time. Ink at the lip of an ascending
// ridge sets from the foot up. A receding peak clears in the other direction.
// Every mark keeps the very same coordinates in both exposures.
function exchangeTimes(old, target, w, h, height, sheetDelay, across, a, b) {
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

export { exchangeTimes };
