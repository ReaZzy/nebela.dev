import type { Place, Frame, Brush, Photo } from "./types.ts";
import { mix, phase, interp, draw, clamp, beat } from "./math.ts";
import { grain } from "./texture.ts";
import { palette, plateWeight } from "./palette.ts";

// The matte carries the full Select Landscape silhouette, including
// overhangs and gaps between branches. Only the walker needs a single path.
// Follow the closest half-coverage crossing to the surveyed route, so the
// walker never climbs onto the gull, a lone branch, or a distant skyline.
function traceTerrain(
  cfg: Place,
  frame: Frame,
  pixels: ImageData["data"] | undefined,
  w: number,
  h: number
) {
  const edge = new Float32Array(w);
  const reach = (15 * (frame.toY(1) - frame.toY(0)) * h) / frame.H;
  for (let x = 0; x < w; x++) {
    const px = frame.fromX(((x + 0.5) * frame.W) / w);
    const y = (frame.toY(interp(cfg.ridge, px)) * h) / frame.H;
    edge[x] = y;
    if (
      !pixels ||
      y < 0 ||
      y >= h ||
      (cfg.id === "water" && px < 268) ||
      (cfg.id === "glacier" && px < 550)
    )
      continue;
    const r = Math.max(2, reach);
    const min = Math.max(1, Math.floor(y - r));
    const max = Math.min(h - 1, Math.ceil(y + r));
    let nearest = r;
    for (let row = min; row <= max; row++) {
      const i = 4 * (row * w + x) + 3;
      const a = pixels[i - 4 * w],
        b = pixels[i];
      if (a >= 128 || b < 128) continue;
      const crossing = row - 0.5 + (127.5 - a) / (b - a);
      const distance = Math.abs(crossing - y);
      if (distance < nearest) {
        nearest = distance;
        edge[x] = crossing;
      }
    }
  }
  return edge;
}

// Tall crops can start above the file. Clip the source explicitly so the
// HTML image and bitmap paths keep the preview's scale and waterline.
function exposePaper(plate: Brush, photo: Photo, [x, y, w, h]: number[]) {
  const { width, height } = plate.canvas;
  const top = Math.max(0, -y);
  const offset = (top * height) / h;
  plate.drawImage(photo, x, y + top, w, h - top, 0, offset, width, height - offset);
}
function* inkRows(frame: Frame, cfg: Place, dark: boolean, dpr: number) {
  const { pic, sx, sy, sw, sh, W, H } = frame;
  // Keep the full-resolution silhouette and ink grid. Only the colour wash
  // comes from the smaller album image, whose aspect ratio can round slightly.
  const photo = pic as Photo;
  const scaleX = photo.width / frame.matte!.width;
  const scaleY = photo.height / frame.matte!.height;
  const region = [sx * scaleX, sy * scaleY, sw * scaleX, sh * scaleY];
  const factor = Math.min(
    2.5,
    3640 / W,
    Math.sqrt(3_300_000 / (W * H)),
    W > 720 ? Math.max(1.65, dpr) : 2.5
  );
  // The colour wash needs at most
  // one sample per original pixel, even on a large Retina display.
  const washScale = Math.min(
    factor,
    sw / W,
    Math.sqrt(1_460_000 / (W * H)),
    Math.max(1.13, 1040 / W)
  );
  const w = Math.ceil(W * washScale),
    h = Math.ceil(H * washScale);
  const paper = [248, 245, 230];
  const wash = draw(w, h),
    small = draw(Math.max(1, Math.round(w / 17)), Math.max(1, Math.round(h / 17)));
  wash.imageSmoothingQuality = small.imageSmoothingQuality = "high";
  exposePaper(wash, photo, region);
  small.drawImage(wash.canvas, 0, 0, small.canvas.width, small.canvas.height);
  const soft = draw(w, h);
  soft.drawImage(small.canvas, 0, 0, w, h);
  yield;
  const src = wash.getImageData(0, 0, w, h),
    a = src.data,
    local = soft.getImageData(0, 0, w, h).data;
  yield;
  // Use exactly the same sampling transform for both. Reuse the blur
  // canvas after reading it. Alpha is coverage. Grey is the local material
  // (water, vegetation, snow or rock), used to place the light.
  let selection: ImageData["data"] | undefined;
  if (frame.matte?.width) {
    soft.clearRect(0, 0, w, h);
    soft.imageSmoothingQuality = "high";
    exposePaper(soft, frame.matte, [sx, sy, sw, sh]);
    selection = soft.getImageData(0, 0, w, h).data;
    yield;
  }
  const edge = traceTerrain(cfg, frame, selection, w, h);
  const raw = Float32Array.from(
    { length: W },
    (_, x) => (edge[Math.floor(((x + 0.5) * w) / W)] * H) / h
  );
  // Keep the skyline for the print and dissolve, even when the path is lower.
  const path =
    "trail" in cfg
      ? Float32Array.from(raw, (_, x) => frame.toY(interp(cfg.trail, frame.fromX(x))))
      : raw;
  const feet = ground(path, W, H);
  const [black, white] = cfg.levels;
  const id = cfg.id,
    [base, highlight] = palette[id],
    light = !dark;
  const X = Float32Array.from(
    { length: w },
    (_, x) => ((region[0] + ((x + 0.5) / w) * region[2]) * 2000) / photo.width
  );
  const Y = Float32Array.from(
    { length: h },
    (_, y) => ((region[1] + ((y + 0.5) / h) * region[3]) * 1333) / photo.height
  );
  const detail = {
    cottage: 0.54,
    saxer: 0.88,
    steam: 0.63,
    evening: 0.59,
    water: 0.51,
    cliff: 0.74,
    sunlight: 0.91,
    glacier: 0.77,
  }[id];
  // Use the old type screen's spacing, with broken strokes of ink instead
  // of glyphs. The pattern stays fixed while weather moves above it.
  const pitch = clamp(W * 0.0057, 4.35, 6.12) * washScale;
  const columns = Float32Array.from(X, (_, i) => (i + 0.5) / (pitch * 0.602));
  const cliff = id === "cliff",
    water = id === "water";
  const inks = base.table,
    second = highlight.table;
  // The shoreline, hull and fog depend on just one axis. Prepare their
  // profiles once, retaining full precision at the edges of the photograph.
  const west = cliff ? Float64Array.from(X, (x) => 1 - phase(x, 1025, 1120)) : null;
  const east = cliff ? Float64Array.from(X, (x) => phase(x, 1120, 1420)) : null;
  const boat = cliff ? Float64Array.from(X, (x) => beat(x, 306, 348, 454, 501)) : null;
  const inlet = cliff ? Float64Array.from(X, (x) => 1 - phase(x, 1017, 1140)) : null;
  const haze = water ? Float64Array.from(X, (x) => 0.83 - 0.37 * phase(x, 1198, 1623)) : null;
  const accentStrength = id === "steam" || cliff ? 0.14 : 0.05;
  const glacier = id === "glacier",
    saxer = id === "saxer",
    warm = id === "cottage" || id === "sunlight";

  function printRow(y: number) {
    const sourceY = Y[y];
    const channel = 1 - phase(sourceY, 508, 565);
    const lakeFog = 1 - phase(sourceY, 499, 683);
    const near = cliff ? 0.69 + 0.31 * phase(sourceY, 799, 871) : 0;
    const far = cliff ? phase(sourceY, 1050, 1160) : 0;
    const hullHeight = cliff ? beat(sourceY, 797, 819, 873, 897) : 0;
    const seaFade = cliff
      ? 0.74 * (1 - phase(sourceY, 803, 861)) + 0.095 * (1 - phase(sourceY, 834, 943))
      : 0;
    const py = ((y + 0.5) * H) / h;
    const line = (y + 0.5) / (pitch * 1.04);
    const dy = line % 1;
    const row = (y & 3) * 4;
    for (let x = 0; x < w; x++) {
      const n = y * w + x,
        k = 4 * n;
      if (!a[k + 3]) continue;
      const coverage = selection ? selection[k + 3] / 255 : clamp(y - edge[x] + 1);
      if (!coverage) {
        a[k + 3] = 0;
        continue;
      }
      const material = selection ? selection[k] / 255 : 0;
      const l = 0.25 * a[k] + 0.64 * a[k + 1] + 0.11 * a[k + 2];
      const halftone = grain[row + (x & 3)];
      const r = local[k],
        g = local[k + 1],
        b = local[k + 2],
        avg = 0.25 * r + 0.64 * g + 0.11 * b;
      const weight = water
        ? channel
        : cliff
          ? near * west![x] + east![x] * far
          : plateWeight(id, r, g, b, avg, X[x], sourceY);
      let stock = weight;
      if (selection) {
        if (glacier) stock = mix(weight, material, 0.29);
        else if (saxer) stock *= material;
        else if (warm) stock *= 0.88 + 0.12 * material;
      }
      const hull = cliff ? boat![x] * hullHeight : 0;
      const exposure = clamp((l - black + detail * (l - avg)) / (white - black));
      const lift = hull ? mix(exposure, clamp((l - 64 + 0.48 * (l - avg)) / 84), hull) : exposure;
      const t = clamp(lift + accentStrength * lift * (1 - lift));
      const stepped = Math.round(t * 14 + halftone * 0.84) / 14;
      const value = mix(t, stepped, 0.71);
      const at = 3 * Math.round(255 * clamp(value * 0.91));
      let opacity = light ? 0.97 - 0.28 * value : 1;
      // The inlet and the lake each have two horizons. Keep the distant
      // bank in the air behind the boat and the near chop, with the darkest
      // feathers printed at full density across the fog.
      if (cliff && X[x] < 1140 && sourceY < 943) {
        const sea = inlet![x] * (1 - hull * phase(l, 142, 57));
        opacity *= 1 - sea * seaFade;
      }
      if (water && sourceY < 683) {
        const fog = phase(l, 54, 112) * lakeFog;
        opacity *= 1 - fog * haze![x];
      }
      if (saxer && selection && material < 1) {
        opacity *= mix(phase(sourceY, 259, 420), 1, material);
      }
      const margin = frame.strength(((x + 0.5) * W) / w, py);
      const col = columns[x];
      const seed = Math.imul((col | 0) + 173 * (line | 0), 0x9e3779b1) >>> 24;
      const dx = col - Math.floor(col);
      const stroke =
        dy > 0.16 &&
        dy < 0.8 &&
        seed > 24 &&
        (Math.abs(dx - 0.5 + (dy - 0.5) * ((seed & 3) - 1.5)) < 0.17 ||
          (dy > 0.52 && dy < 0.74 && dx > 0.1 && dx < 0.88 && seed & 4));
      const tint = 0.05 + 0.24 * value;
      // Most samples carry no stroke. Only mix an accent where a mark
      // actually crosses this row of the screen.
      let alpha = 0,
        accent = 0;
      if (stroke) {
        const darkMark = light && t >= 0.32;
        accent = darkMark ? 0x0d1f1a : (stock > 0.5 ? highlight : base).glint;
        const strength = light
          ? darkMark
            ? 0.36 + 0.44 * phase(t, 0.32, 0.9)
            : 0.28 + 0.34 * (1 - t / 0.32)
          : 0.22 + 0.62 * t;
        alpha = strength * (water ? 0.82 : 1);
      }
      for (let c = 0; c < 3; c++) {
        const inkColor = mix(inks[at + c], second[at + c], stock);
        const baseColor = light ? mix(inkColor, paper[c], tint) : inkColor;
        a[k + c] = alpha ? mix(baseColor, (accent >> (16 - 8 * c)) & 255, alpha) : baseColor;
      }
      a[k + 3] *= opacity * coverage * margin;
    }
  }
  for (let y = 0; y < h; y++) {
    if (!(y % 12)) yield;
    printRow(y);
  }
  yield;
  wash.putImageData(src, 0, 0);
  return { print: wash.canvas, pixels: src, edge: raw, feet };
}
function ground(raw: Float32Array, w: number, h: number) {
  const result = new Float32Array(w),
    r = Math.max(2, Math.floor(w * 0.007));
  for (let i = 0; i < w; i++) {
    let sum = 0,
      weight = 0;
    for (let j = -r; j <= r; j++) {
      const v = r + 1 - Math.abs(j);
      sum += v * raw[clamp(i + j, 0, w - 1)];
      weight += v;
    }
    const smoothed = (0.62 * sum) / weight + 0.38 * raw[i] + 1.2;
    // Stay faithful to steep drops without burying the walker inside cliffs or floating in air.
    result[i] = clamp(clamp(smoothed, raw[i] - 2.4, raw[i] + 2.4), 0, h - 1);
  }
  return result;
}

function* paperScreen(print: CanvasImageSource, W: number, H: number, dark: boolean) {
  // One fixed screen for the whole ridge. Keep the photograph's alpha
  // intact so even the first grey impression has the final silhouette.
  const w = Math.min(W, 800, Math.round(Math.sqrt((320000 * W) / H)));
  const h = Math.max(1, Math.ceil((w * H) / W));
  const plate = draw(w, h);
  plate.drawImage(print, 0, 0, w, h);
  const frame = plate.getImageData(0, 0, w, h);
  const pixels = frame.data;
  const paper = dark ? 24 : 247;
  const ink = dark ? 219 : 32;
  const tone = new Uint8ClampedArray(w * h);
  const timing = new Uint8Array(w * h);
  const offsets = new Uint32Array(17);
  for (let y = 0; y < h; y++) {
    if (!(y % 32)) yield;
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const k = i * 4;
      if (!pixels[k + 3]) continue;
      const luma = pixels[k] * 0.26 + pixels[k + 1] * 0.64 + pixels[k + 2] * 0.1;
      const density = clamp((luma - paper) / (ink - paper));
      const dot = grain[(x & 3) + 4 * (y & 3)];
      // Strong marks settle first, followed by finer, interleaved dots.
      timing[i] = Math.round(10 * (0.5 + dot) + 5 * (1 - density));
      offsets[timing[i] + 1]++;
      const grey = Math.round(paper + (ink - paper) * (0.1 + 0.45 * density));
      const depth = Math.round(clamp(density + dot / 4) * 4) / 4;
      tone[i] = Math.round(paper + (ink - paper) * depth);
      pixels[k] = pixels[k + 1] = pixels[k + 2] = grey;
    }
  }

  // Bucket the marks by ink step so the animation never has to scan the
  // whole plate. Each entry packs a pixel index and its final grey level.
  for (let i = 1; i < offsets.length; i++) offsets[i] += offsets[i - 1];
  const next = offsets.slice();
  const marks = new Uint32Array(offsets[16]);
  for (let i = 0; i < timing.length; i++) {
    if (pixels[i * 4 + 3]) marks[next[timing[i]]++] = (i << 8) | tone[i];
  }
  return { frame, offsets, marks };
}

export { inkRows, paperScreen };
