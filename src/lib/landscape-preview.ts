import sharp from "sharp";
import { places } from "@/content/terrain";
import { framingFor } from "@/scripts/scene/crop";

// Four bits per sample, including transparency. Only store rows that can
// appear on screen. The browser can paint these without decoding a URL.
async function preview({ id, frame, levels: [black, white] }: (typeof places)[number]) {
  const width = 192;
  const height = 128;
  const top = Math.floor((frame[5] * height) / 1333);
  const end = Math.ceil((frame[4] * height) / 1333);
  const resize = (src: string) => sharp(src).resize(width, height, { fit: "fill" });
  const [light, mask] = await Promise.all([
    resize("public/photos/" + id + ".jpg")
      .greyscale()
      .raw()
      .toBuffer(),
    resize("public/scenes/" + id + ".png")
      .extractChannel("alpha")
      .raw()
      .toBuffer(),
  ]);
  const packed = Buffer.alloc(((end - top) * width) / 2);
  for (let i = 0; i < packed.length * 2; i++) {
    const n = i + top * width;
    if (mask[n] < 128) continue;
    const value = Math.min(1, Math.max(0, (light[n] - black) / (white - black)));
    packed[i >> 1] |= (1 + Math.round(14 * value)) << ((i & 1) * 4);
  }
  return { id, frame, width, height, top, samples: packed.toString("base64") };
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
  const W = land.clientWidth;
  if (!W || land.dataset.ready) return;
  const { x, span, bottom, available } = crop(land, item, W, document.body.clientHeight);
  const { width, height, top, samples } = item;
  const bytes = atob(samples);
  const dark = document.documentElement.dataset.theme === "dark";
  const canvas = land.querySelector<HTMLCanvasElement>(".impression")!;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const image = ctx.createImageData(width, height);
  for (let i = 0; i < bytes.length * 2; i++) {
    const code = (bytes.charCodeAt(i >> 1) >> ((i & 1) * 4)) & 15;
    if (!code) continue;
    const k = (top * width + i) * 4;
    const value = (code - 1) / 14;
    const grey = dark ? 44 + 80 * value : 131 + 91 * value;
    image.data[k] = image.data[k + 1] = image.data[k + 2] = grey;
    image.data[k + 3] = dark ? 255 : 245 - 72 * value;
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
