// Scene geometry is hand placed on the five 720 × 480 proof sheets.
// Coordinates stay in the photograph when the user recomposes.
const roof = [
  [0, 267],
  [154, 254],
  [346, 245],
  [354, 230],
  [373, 207],
  [404, 204],
  [425, 183],
  [428, 170],
  [445, 171],
  [445, 181],
  [577, 177],
  [578, 166],
  [597, 166],
  [598, 175],
  [614, 215],
  [641, 232],
  [655, 230],
  [720, 216],
];
const grass = [
  [0, 355],
  [100, 360],
  [207, 406],
  [332, 393],
  [480, 350],
  [546, 324],
  [682, 220],
  [720, 156],
];
const steam = [
  [0, 209],
  [194, 185],
  [250, 151],
  [329, 150],
  [373, 179],
  [411, 214],
  [473, 217],
  [515, 268],
  [609, 356],
  [720, 405],
];
const bluffs = [
  [0, 0],
  [176, 0],
  [189, 225],
  [242, 345],
  [307, 310],
  [333, 351],
  [390, 368],
  [413, 389],
  [485, 271],
  [537, 237],
  [586, 168],
  [638, 61],
  [720, 0],
];
const subject = [
  [0, 0],
  [225, 0],
  [275, 148],
  [259, 201],
  [289, 258],
  [320, 314],
  [364, 440],
  [472, 440],
  [513, 380],
  [552, 299],
  [565, 212],
  [585, 161],
  [608, 90],
  [660, 0],
  [720, 0],
];
function depthAt(id, x, y) {
  const g = (v, k) => phase(y, v - k, v + k);
  if (id === 0) {
    const stand = interp(roof, x),
      front = clamp(236 + (608 - x) * 0.052, 220, 271);
    return 0.045 + 0.305 * g(stand, 3) + 0.118 * g(front, 12) + 0.54 * phase(y, front, 410);
  }
  if (id === 1) {
    const rim = (interp(alpine, (x * 450) / 720) * 480) / 300;
    return (
      0.04 +
      0.26 * g(rim, 5) +
      0.19 * phase(y, rim, 353) +
      0.22 * g(interp(grass, x), 15) +
      0.29 * phase(y, 351, 467)
    );
  }
  if (id === 2)
    return (
      0.08 +
      0.17 * phase(y, 43, 188) +
      0.25 * g(interp(steam, x), 16) +
      0.28 * phase(y, 199, 390) +
      0.2 * g(432, 13)
    );
  if (id === 3) {
    const ice = interp(bluffs, x);
    return 0.05 + 0.121 * phase(y, 110, 270) + 0.48 * g(ice, 6) + 0.28 * phase(y, 247, 456);
  }
  const trees = interp(subject, x);
  return (
    0.055 +
    0.07 * phase(y, 119, 283) +
    0.42 * g(trees, 9) +
    0.26 * phase(y, 295, 466) +
    0.19 * g(399, 11)
  );
}
let lensCache = null,
  focusPull = null;
function glassPlate(photo, id) {
  if (lensCache?.photo === photo) return lensCache;
  const mask = draw(360, 240),
    soft = draw(1080, 720),
    layer = draw(1080, 720);
  const depth = new Uint8ClampedArray(360 * 240),
    pixel = mask.createImageData(360, 240);
  mask.drawImage(photo, 0, 0, 360, 240);
  const colors = mask.getImageData(0, 0, 360, 240).data;
  for (let y = 0; y < 240; y++)
    for (let x = 0; x < 360; x++) {
      const n = y * 360 + x,
        px = x * 2 + 1,
        py = y * 2 + 1,
        l = colors[4 * n + 1];
      let d = depthAt(id, px, py);
      if (id === 4) {
        const border = interp(subject, px);
        const foliage = 1 - phase(l, 70, 152),
          reach = 1 - phase(Math.abs(py - border), 28, 113);
        const trees = phase(py, border - 8, border + 8);
        d += 0.42 * (foliage - trees) * reach;
        if (py < 280 && (px < 315 || px > 510)) d = 0.057 + 0.5 * foliage;
      } else if (id === 3) {
        let threshold = interp(bluffs, px);
        const edgeCoord = px < 255 ? 188 + Math.max(0, py - 214) * 0.32 : 0;
        const fx = px < 255 ? phase(edgeCoord - px, -12, 12) : phase(py - threshold, -15, 15);
        const t = phase(l, 102, 171);
        const proximity = 1 - phase(Math.abs(px < 255 ? edgeCoord - px : py - threshold), 12, 48);
        d =
          0.05 +
          0.121 * phase(py, 110, 270) +
          0.48 * mix(fx, t, proximity * 0.79) +
          0.28 * phase(py, 247, 456);
      }
      depth[n] = Math.round(255 * d);
    }
  const small = draw("filter" in soft ? 477 : 140, "filter" in soft ? 318 : 93);
  small.imageSmoothingQuality = "high";
  small.drawImage(photo, 0, 0, small.canvas.width, small.canvas.height);
  soft.save();
  if ("filter" in soft) soft.filter = "blur(4.6px)";
  soft.drawImage(small.canvas, -1, -1, 1082, 722);
  soft.restore();
  lensCache = { photo, soft, layer, mask, pixel, depth, at: -1 };
  return lensCache;
}
function lensPaint(g, target, photo, region, pose) {
  if (!Number.isFinite(pose.depth)) return;
  const cache = glassPlate(photo, pick);
  const z = Math.round(pose.depth * 255);
  const { soft, layer, mask, pixel, depth } = cache;
  if (cache.at !== z) {
    const lut = new Uint8ClampedArray(256);
    for (let i = 0; i < 256; i++) lut[i] = 254 * phase(Math.abs(z - i), 15, 117);
    const data = pixel.data;
    for (let i = 0; i < depth.length; i++) data[4 * i + 3] = lut[depth[i]];
    mask.putImageData(pixel, 0, 0);
    layer.globalCompositeOperation = "copy";
    layer.drawImage(soft.canvas, 0, 0);
    layer.globalCompositeOperation = "destination-in";
    layer.drawImage(mask.canvas, 0, 0, 1080, 720);
    layer.globalCompositeOperation = "source-over";
    cache.at = z;
  }
  const xs = 1080 / photo.naturalWidth,
    ys = 720 / photo.naturalHeight;
  g.drawImage(
    layer.canvas,
    region[0] * xs,
    region[1] * ys,
    region[2] * xs,
    region[3] * ys,
    0,
    0,
    target.width,
    target.height
  );
}
function rackSubject(point, instant) {
  const photo = frameSource(),
    p = cam.preset;
  if (!photo?.naturalWidth || !p) return;
  const [x, y, w, h] = photoRect(photo, p);
  p.worldX = (x + w * point.x) / photo.naturalWidth;
  p.worldY = (y + h * point.y) / photo.naturalHeight;
  const z = depthAt(pick, p.worldX * 720, p.worldY * 480);
  focusPull = { from: p.depth ?? (z < 0.45 ? 0.766 : 0.091), to: z, start: time, instant };
}
function moveFocus() {
  if (!focusPull || !cam.preset) return;
  const n = focusPull.instant ? 1 : phase(time - focusPull.start, 0.012, 0.16);
  cam.preset.depth = mix(focusPull.from, focusPull.to, n);
  paintView(n === 1);
  if (n === 1) focusPull = null;
}
function trackFocus() {
  const p = cam.preset,
    src = frameSource();
  if (!p || !Number.isFinite(p.worldX)) return;
  const [x, y, w, h] = photoRect(src, p);
  cam.point = {
    x: (p.worldX * src.naturalWidth - x) / w,
    y: (p.worldY * src.naturalHeight - y) / h,
  };
  p.fx = cam.point.x;
  p.fy = cam.point.y;
}
