import sharp from "sharp";
import { places } from "@/content/terrain";
import { framingFor } from "@/scripts/scene/crop";
import { mix, clamp } from "@/scripts/scene/math.js";
import { palette, plateWeight, skyPalette } from "@/scripts/scene/palette.js";

const paper = [248, 245, 230];

function buildSwatches(id: (typeof places)[number]["id"], dark: boolean) {
  const [base, highlight] = palette[id];
  const lut = new Uint8Array(15 * 4);
  for (let i = 0; i < 15; i++) {
    const isHighlight = i >= 9;
    const v = isHighlight ? (i - 9) / 5 : i / 8;
    const inks = isHighlight ? highlight.table : base.table;
    const at = 3 * Math.round(255 * clamp(v * 0.91));
    const k = i * 4;
    for (let c = 0; c < 3; c++) {
      const col = inks[at + c];
      lut[k + c] = Math.round(dark ? col : mix(col, paper[c], 0.05 + 0.24 * v));
    }
    lut[k + 3] = dark ? 255 : Math.round(255 * (0.97 - 0.28 * v));
  }
  return Buffer.from(lut).toString("base64");
}

// Four bits per sample: 0 is transparent, 1..9 are relief ink levels,
// 10..15 are subject ink levels. Only store rows that can appear on screen.
async function preview({ id, frame, levels: [black, white] }: (typeof places)[number]) {
  const width = 160;
  const height = 107;
  const top = Math.floor((frame[5] * height) / 1333);
  const end = Math.ceil((frame[4] * height) / 1333);
  const resize = (src: string) => sharp(src).resize(width, height, { fit: "fill" });
  const [rgb, matte] = await Promise.all([
    resize("public/photos/" + id + ".jpg")
      .removeAlpha()
      .raw()
      .toBuffer(),
    resize("public/scenes/" + id + ".png")
      .ensureAlpha()
      .raw()
      .toBuffer(),
  ]);
  const packed = Buffer.alloc(((end - top) * width) / 2);
  const liftScale = id === "cliff" || id === "steam" ? 0.14 : 0.05;
  for (let i = 0; i < packed.length * 2; i++) {
    const n = i + top * width;
    const mk = n * 4;
    if (matte[mk + 3] < 128) continue;
    const rk = n * 3;
    const r = rgb[rk],
      g = rgb[rk + 1],
      b = rgb[rk + 2];
    const l = 0.25 * r + 0.64 * g + 0.11 * b;
    const px = ((n % width) + 0.5) * (2000 / width);
    const py = (Math.floor(n / width) + 0.5) * (1333 / height);
    const material = matte[mk] / 255;
    let stock = plateWeight(id, r, g, b, l, px, py);
    if (id === "glacier") stock = mix(stock, material, 0.29);
    else if (id === "saxer") stock *= material;
    else if (id === "cottage" || id === "sunlight") stock *= 0.88 + 0.12 * material;
    const exposure = clamp((l - black) / (white - black));
    const t = clamp(exposure + liftScale * exposure * (1 - exposure));
    const code = stock < 0.5 ? 1 + Math.round(8 * t) : 10 + Math.round(5 * t);
    packed[i >> 1] |= code << ((i & 1) * 4);
  }
  const sky = skyPalette[id];
  return {
    id,
    frame,
    width,
    height,
    top,
    samples: packed.toString("base64"),
    light: buildSwatches(id, false),
    dark: buildSwatches(id, true),
    skyLight: sky.paper,
    skyDark: sky.graphite,
  };
}

type Preview = Awaited<ReturnType<typeof preview>>;

// This runs synchronously at the end of the landscape markup. Keep it
// self-contained so Astro can inline it along with the exact scene crop.
function paint(previews: Preview[], crop: typeof framingFor) {
  const land = document.querySelector<HTMLElement>(".land")!;
  let stored: string | null = null;
  try {
    stored = sessionStorage.getItem("reading-scene");
  } catch {}
  const selected =
    document.querySelector<HTMLElement>(".frame[aria-pressed=true]")?.dataset.place ?? stored;
  const item = previews.find((p) => p.id === selected) ?? previews[0];
  const win = window as Window & { __landPreload?: Record<string, Promise<HTMLImageElement>> };
  if (!win.__landPreload) {
    const preload = (src: string) => {
      const img = new Image();
      img.fetchPriority = "high";
      img.decoding = "async";
      img.src = src;
      const done = img.decode().then(() => img);
      done.catch(() => {});
      return done;
    };
    win.__landPreload = {
      ["/photos/" + item.id + ".jpg"]: preload("/photos/" + item.id + ".jpg"),
      ["/scenes/" + item.id + ".png"]: preload("/scenes/" + item.id + ".png"),
    };
  }
  const W = land.clientWidth;
  if (!W || land.dataset.ready) return;
  const { x, span, bottom, available } = crop(land, item, W, document.body.clientHeight);
  const { width, height, top, samples } = item;
  const bytes = atob(samples);
  const dark = document.documentElement.dataset.theme === "dark";
  const lut = atob(dark ? item.dark : item.light);
  const sky = dark ? item.skyDark : item.skyLight;
  const cropBox = land.querySelector<HTMLElement>(".preview-crop");
  if (cropBox) {
    cropBox.style.background =
      "linear-gradient(to bottom, transparent 18%, #" +
      sky[1] +
      (dark ? "66" : "55") +
      " 62%, #" +
      sky[2] +
      (dark ? "88" : "77") +
      " 100%)";
  }
  const canvas = land.querySelector<HTMLCanvasElement>(".impression")!;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < bytes.length * 2; i++) {
    const code = (bytes.charCodeAt(i >> 1) >> ((i & 1) * 4)) & 15;
    if (!code) continue;
    const k = (top * width + i) * 4;
    const lk = (code - 1) * 4;
    image.data[k] = lut.charCodeAt(lk);
    image.data[k + 1] = lut.charCodeAt(lk + 1);
    image.data[k + 2] = lut.charCodeAt(lk + 2);
    image.data[k + 3] = lut.charCodeAt(lk + 3);
  }
  ctx.putImageData(image, 0, 0);
  const scale = W / span;
  const foreground = (1333 - bottom) * scale;
  canvas.style.width = 2000 * scale + "px";
  canvas.style.height = 1333 * scale + "px";
  canvas.style.left = -x * scale + "px";
  canvas.style.bottom = -foreground + "px";
  const feather = Math.min(274, Math.max(94, available * 0.65));
  const start = foreground + available + feather * 0.195;
  canvas.style.maskImage =
    "linear-gradient(to top, black " + (start - feather) + "px, transparent " + start + "px)";
}

const previews = places.map(preview);
export async function landscapePreview(_selectable?: boolean) {
  const data = await Promise.all(previews);
  return `(${paint})(${JSON.stringify(data)}, ${framingFor});`;
}
