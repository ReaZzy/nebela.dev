import { draw, phase, mix, rand, smooth, fract } from "./math.ts";

// The sky, the print and its opening share one stationary halftone screen.
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const grain = Float32Array.from(bayer, (n) => (n - 7.5) / 15);

// Soft, irregular ink stamps. Their texture is fixed in the stamp's own
// coordinates so the edges don't sparkle as the air moves.
function cloudStamp(seed: number, color: number) {
  const w = 168,
    h = 98,
    g = draw(w, h);
  const texture = g.createImageData(w, h),
    data = texture.data;
  const noise = Float32Array.from({ length: 4096 }, (_, i) => rand(seed * 912 + i));
  function sample(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y) * 64,
      a = smooth(fract(x)),
      b = smooth(fract(y));
    return mix(
      mix(noise[i + j], noise[i + j + 1], a),
      mix(noise[i + j + 64], noise[i + j + 65], a),
      b
    );
  }
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h,
        p = 4 * (j * w + i);
      const n =
        sample(2 + u * 5, v * 3) * 0.51 +
        sample(3 + u * 11, 7 + v * 7) * 0.29 +
        sample(u * 25, v * 15) * 0.14 +
        sample(u * 57, v * 34) * 0.06;
      const r = (2 * u - 1) ** 2 + (2 * v - 1) ** 2;
      const density = phase(n - 0.4 * r, 0.18, 0.72) * phase(r, 1, 0.42);
      data[p] = color >> 16;
      data[p + 1] = (color >> 8) & 255;
      data[p + 2] = color & 255;
      data[p + 3] = 255 * density * (0.94 + 0.12 * grain[(i & 3) + 4 * (j & 3)]);
    }
  g.putImageData(texture, 0, 0);
  return g.canvas;
}

export { grain, cloudStamp };
