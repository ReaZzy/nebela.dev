import { beat, clamp, draw, phase, rand, wave } from "./math.ts";
import type { project } from "./frame.ts";

type View = ReturnType<typeof project> & { print: HTMLCanvasElement };

// Size the photograph to the visible crop. Rendering at source resolution
// on large screens avoids both throwing away detail and enlarging it twice.
function developPhoto(view: View, photo: HTMLImageElement, available: number) {
  const { W, H, toX, toY } = view;
  const fullWidth = toX(2000) - toX(0);
  const density = Math.min(devicePixelRatio, photo.naturalWidth / fullWidth);
  const width = Math.max(1, Math.round(W * density));
  const height = Math.max(1, Math.round(H * density));
  const ctx = draw(width, height, false);
  ctx.imageSmoothingQuality = "high";
  ctx.scale(width / W, height / H);

  // Keep the silhouette and feathered sky at photo resolution. The coarser
  // grain below controls timing only and disappears entirely at full exposure.
  ctx.drawImage(view.print, 0, 0, W, H);
  const top = Math.max(0, H - available, toY(0));
  const feather = clamp((H - top) * 0.48, 48, 165);
  function fade(start: number, depth: number) {
    const gradient = ctx.createLinearGradient(0, start, 0, start + depth);
    for (let i = 0; i <= 8; i++) gradient.addColorStop(i / 8, `rgba(0,0,0,${phase(i, 0, 8)})`);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, W, H);
  }
  fade(top, feather);
  if (toY(0) > -32) {
    ctx.globalCompositeOperation = "destination-in";
    fade(toY(0), 32);
  }
  ctx.globalCompositeOperation = "source-in";
  ctx.drawImage(photo, toX(0), toY(0), fullWidth, toY(1333) - toY(0));
  return ctx.canvas;
}

// The plate and the photo share a projection, including the fractional crop
// at the waterline. Only the opacity of each stationary grain changes.
export function expose(
  plate: HTMLElement,
  view: View,
  photo: HTMLImageElement,
  available: number,
  focusX: number,
  focusY: number
) {
  const { W, H } = view;
  const developed = developPhoto(view, photo, available);
  const ctx = draw(developed.width, developed.height, false);
  const canvas = ctx.canvas as HTMLCanvasElement;
  canvas.className = "exposure";
  canvas.setAttribute("aria-hidden", "true");
  const grain = clamp(W / 540, 1.35, 2.8);
  const mask = draw(Math.ceil(W / grain), Math.ceil(H / grain));
  const { width, height } = mask.canvas;
  const pixels = mask.createImageData(width, height);
  const times = new Uint8Array(width * height);
  const far = Math.hypot(Math.max(focusX, W - focusX), Math.max(focusY, H - focusY));
  const fade = Float32Array.from({ length: 511 }, (_, i) => phase(i - 255, 0, 40));
  for (let j = 0, k = 0; j < height; j++) {
    const y = ((j + 0.5) * H) / height;
    for (let i = 0; i < width; i++, k++) {
      const x = ((i + 0.5) * W) / width;
      const distance = Math.hypot(x - focusX, y - focusY) / far;
      const ripple = 0.035 * wave(x / 420 + y / 170) + 0.018 * wave(y / 99 - x / 216);
      times[k] = 15 + 130 * distance + 55 * rand(k) + 230 * ripple;
    }
  }
  ctx.imageSmoothingEnabled = false;
  plate.append(canvas);
  let previous = -1;
  return {
    canvas,
    visibility: 1,
    paint(age: number) {
      const amount = beat(age, 0.08, 0.97, 1.97, 2.77);
      const now = Math.round(amount * 255);
      if (previous === now) return;
      previous = now;
      // Let the photographer disappear into the picture, then come back
      // checking the camera. The button and its focus ring stay in place.
      this.visibility = 1 - phase(amount, 0.26, 0.79);
      plate.style.setProperty("--figure-opacity", String(this.visibility));
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(developed, 0, 0);
      if (now === 255) return;
      for (let i = 0; i < times.length; i++) {
        pixels.data[4 * i + 3] = 255 * fade[now + 255 - times[i]];
      }
      mask.putImageData(pixels, 0, 0);
      ctx.globalCompositeOperation = "destination-in";
      ctx.drawImage(mask.canvas, 0, 0, canvas.width, canvas.height);
    },
    remove() {
      canvas.remove();
      plate.style.removeProperty("--figure-opacity");
    },
  };
}
