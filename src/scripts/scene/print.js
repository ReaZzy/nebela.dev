import { mix, smooth, phase, interp, draw, clamp, beat } from "./math.js";
import { nightInk } from "./engine.js";
// One stationary halftone screen, also used to develop the stack and the opening.
const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const grain = Float32Array.from(bayer, (n) => (n - 7.5) / 15);

// Each negative has two inks. The first describes relief, the second is
// reserved for its subject.
function inkScale(colors) {
  const values = colors.split(" ").map((c) => parseInt(c, 16));
  const table = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const p = (i / 255) * (values.length - 2),
      j = Math.floor(p);
    for (let k = 0; k < 3; k++) {
      const s = 16 - k * 8;
      table[3 * i + k] = mix((values[j] >> s) & 255, (values[j + 1] >> s) & 255, p - j);
    }
  }
  return { table, glint: values.at(-1) };
}
const palette = {
  cottage: [
    "0e1618 1a2b2c 405653 708684 b9ccbf e8ffdf",
    "0b1c16 173c25 486c34 959654 dcc785 ffeccb",
  ],
  saxer: ["091620 1a304a 446387 839ca9 e0d7b9 fff4de", "081a19 15432e 4b7638 8bad40 d3dc76 fff9bd"],
  steam: ["0a1414 142c25 334837 58724f 9da773 d5dfb2", "181e22 393e40 716e65 b09c8b ead3b7 fff7e9"],
  evening: [
    "10141e 222940 4d5372 8188a3 b3bbcd f9dda9",
    "282238 5d475f 915d6d d08167 ffc680 fff1c5",
  ],
  water: ["07151b 0b2a34 29535c 609899 bdd8cf e7f6e1", "0c171c 263a42 465b64 6f858e abbec0 e7f1e7"],
  cliff: ["0c1116 1b262d 33444a 616c66 a0ad99 f6e5bb", "0a1626 11364a 296175 6192a0 afd5d5 ecf9ff"],
  sunlight: [
    "0e1a1b 182f26 405938 81894c b9b96a edf5af",
    "141b16 384928 8a642c e19b44 ffd779 fff7c4",
  ],
  glacier: [
    "0d141e 212936 484457 897784 bca995 f7eddb",
    "0d1d2b 123950 336d87 78adc0 c4e0e1 eaffff",
  ],
};
for (const id of Object.keys(palette)) palette[id] = palette[id].map(inkScale);

function plateWeight(id, red, green, blue, l, x, y) {
  switch (id) {
    case "cottage":
      return smooth((green - blue - 4) / 24);
    case "saxer":
      return smooth((green - blue - 9) / 29);
    case "steam":
      return smooth((l - 27) / 67 + (red - green - 2) * 0.018);
    case "evening":
      return smooth((l - 118) / 75) * smooth((red - blue + 24) / 54);
    case "water":
      return 1 - phase(y, 508, 565);
    case "cliff":
      return (
        (0.69 + 0.31 * phase(y, 799, 871)) * (1 - phase(x, 1025, 1120)) +
        phase(x, 1120, 1420) * phase(y, 1050, 1160)
      );
    case "sunlight":
      return smooth((red - green + 4) / 34);
    case "glacier":
      return smooth((l - 94) / 63 + (blue - red) * 0.013);
  }
  return 0;
}

// The matte carries the full Select Landscape silhouette, including
// overhangs and gaps between branches. Only the walker needs a single path.
// Follow the closest half-coverage crossing to the surveyed route, so the
// walker never climbs onto the gull, a lone branch, or a distant skyline.
function traceTerrain(cfg, frame, pixels, w, h) {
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

// A single source rectangle. The browser clips at the true edges of the file.
function exposePaper(plate, photo, region) {
  plate.drawImage(photo, ...region, 0, 0, plate.canvas.width, plate.canvas.height);
}
// Yield between scanline batches. Never commit a partial plate or finish
// work superseded by a resize, a theme change or a new selection.
async function finishPrint(job, current, budget = 7) {
  let start = performance.now();
  while (current()) {
    const step = job.next();
    if (step.done) return step.value;
    if (performance.now() - start < budget) continue;
    // Each batch resumes the same generator after the browser paints.
    // oxlint-disable-next-line no-await-in-loop
    await new Promise(requestAnimationFrame);
    start = performance.now();
  }
}
function* inkRows(frame, cfg) {
  const { pic: photo, sx, sy, sw, sh, W, H } = frame;
  const region = [sx, sy, sw, sh];
  const factor = Math.min(
    2.5,
    3640 / W,
    Math.sqrt(3_300_000 / (W * H)),
    W > 720 ? Math.max(1.65, window.devicePixelRatio || 1) : 2.5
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
  let selection;
  if (frame.matte?.naturalWidth) {
    soft.clearRect(0, 0, w, h);
    soft.imageSmoothingQuality = "high";
    exposePaper(soft, frame.matte, region);
    selection = soft.getImageData(0, 0, w, h).data;
    yield;
  }
  const edge = traceTerrain(cfg, frame, selection, w, h);
  const raw = Float32Array.from(
    { length: W },
    (_, x) => (edge[Math.floor(((x + 0.5) * w) / W)] * H) / h
  );
  const feet = ground(raw, W, H);
  const [black, white] = cfg.levels;
  const id = cfg.id,
    [base, highlight] = palette[id],
    light = !nightInk();
  const X = Float32Array.from(
    { length: w },
    (_, x) => ((region[0] + ((x + 0.5) / w) * region[2]) * 2000) / photo.naturalWidth
  );
  const Y = Float32Array.from(
    { length: h },
    (_, y) => ((region[1] + ((y + 0.5) / h) * region[3]) * 1333) / photo.naturalHeight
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
  for (let y = 0; y < h; y++) {
    const line = (y + 0.5) / (pitch * 1.04);
    const dy = line % 1;
    if (!(y % 12)) yield;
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
      const weight = plateWeight(id, r, g, b, avg, X[x], Y[y]);
      let stock = weight;
      if (selection) {
        if (id === "glacier") stock = mix(weight, material, 0.29);
        if (id === "saxer") stock *= material;
        if (id === "cottage" || id === "sunlight") stock *= 0.88 + 0.12 * material;
      }
      const hull =
        id === "cliff" ? beat(X[x], 306, 348, 454, 501) * beat(Y[y], 797, 819, 873, 897) : 0;
      const exposure = clamp((l - black + detail * (l - avg)) / (white - black));
      const lift = hull ? mix(exposure, clamp((l - 64 + 0.48 * (l - avg)) / 84), hull) : exposure;
      const t = clamp(lift + (id === "cliff" || id === "steam" ? 0.14 : 0.05) * lift * (1 - lift));
      const stepped = Math.round(t * 14 + halftone * 0.84) / 14;
      const value = mix(t, stepped, 0.71);
      const at = 3 * Math.round(255 * clamp(value * 0.91));
      const inks = base.table,
        second = highlight.table;
      let opacity = light ? 0.97 - 0.28 * value : 1;
      // The inlet and the lake each have two horizons. Keep the distant
      // bank in the air behind the boat and the near chop, with the darkest
      // feathers printed at full density across the fog.
      if (id === "cliff" && X[x] < 1140 && Y[y] < 943) {
        const sea = (1 - phase(X[x], 1017, 1140)) * (1 - hull * phase(l, 142, 57));
        opacity *=
          1 - sea * (0.74 * (1 - phase(Y[y], 803, 861)) + 0.095 * (1 - phase(Y[y], 834, 943)));
      }
      if (id === "water" && Y[y] < 683) {
        const fog = phase(l, 54, 112) * (1 - phase(Y[y], 499, 683));
        opacity *= 1 - fog * (0.83 - 0.37 * phase(X[x], 1198, 1623));
      }
      if (id === "saxer" && selection && material < 1) {
        opacity *= mix(phase(Y[y], 259, 420), 1, material);
      }
      const margin = frame.strength(((x + 0.5) * W) / w, ((y + 0.5) * H) / h);
      const col = columns[x];
      const seed = Math.imul((col | 0) + 173 * (line | 0), 0x9e3779b1) >>> 24;
      const dx = col % 1;
      const stroke =
        dy > 0.17 &&
        dy < 0.78 &&
        seed > 37 &&
        (Math.abs(dx - 0.5 + (dy - 0.5) * ((seed & 3) - 1.5)) < 0.15 ||
          (dy > 0.54 && dy < 0.72 && dx > 0.1 && dx < 0.88 && seed & 4));
      const strength = light ? 1 - t : t;
      const accent = light ? 0x162e27 : (stock > 0.5 ? highlight : base).glint;
      const alpha = stroke ? (0.08 + 0.58 * strength) * (id === "water" ? 0.66 : 1) : 0;
      for (let c = 0; c < 3; c++) {
        const color = mix(
          mix(inks[at + c], second[at + c], stock),
          (accent >> (16 - 8 * c)) & 255,
          alpha
        );
        a[k + c] = light ? mix(color, paper[c], 0.05 + 0.24 * value) : color;
      }
      a[k + 3] *= opacity * coverage * margin;
    }
  }
  yield;
  wash.putImageData(src, 0, 0);
  return { print: wash.canvas, edge: raw, feet };
}
function ground(raw, w, h) {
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

export { finishPrint, inkRows, grain };
