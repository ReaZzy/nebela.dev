import { beat, clamp, draw, phase, rand, wave } from "./math.ts";
import type { project } from "./frame.ts";

type View = ReturnType<typeof project>;

// The plate and the photo share a projection, including the fractional crop
// at the waterline. Only the opacity of each stationary grain changes.
export function expose(
  plate: HTMLElement,
  view: View & { print: HTMLCanvasElement },
  photo: HTMLImageElement,
  available: number,
  focusX: number,
  focusY: number
) {
  const { W, H, toX, toY } = view;
  const density = Math.min(devicePixelRatio, 2, Math.sqrt(1_200_000 / (W * H)));
  const ctx = draw(
    Math.max(1, Math.round(W * density)),
    Math.max(1, Math.round(H * density)),
    false
  );
  const canvas = ctx.canvas as HTMLCanvasElement;
  canvas.className = "exposure";
  canvas.setAttribute("aria-hidden", "true");
  const grain = clamp(W / 540, 1.35, 2.8);
  const mask = draw(Math.ceil(W / grain), Math.ceil(H / grain));
  const { width, height } = mask.canvas;
  mask.drawImage(view.print, 0, 0, width, height);
  const pixels = mask.getImageData(0, 0, width, height);
  const coverage = new Uint8Array(width * height);
  const times = new Uint8Array(width * height);
  const top = Math.max(0, H - available, toY(0));
  const feather = clamp((H - top) * 0.48, 48, 165);
  const far = Math.hypot(Math.max(focusX, W - focusX), Math.max(focusY, H - focusY));
  const fade = Float32Array.from({ length: 511 }, (_, i) => phase(i - 255, 0, 40));
  for (let j = 0, k = 0; j < height; j++) {
    const y = ((j + 0.5) * H) / height;
    // Let the sky disperse toward the caption, but resolve every inked
    // peak and treetop. The original file can start below the canvas top.
    const sky = phase(y, top, top + feather);
    const border = phase(y, toY(0), toY(0) + 32);
    for (let i = 0; i < width; i++, k++) {
      const ink = pixels.data[k * 4 + 3];
      coverage[k] = (ink + (255 - ink) * sky) * border;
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
      for (let i = 0; i < times.length; i++) {
        pixels.data[4 * i + 3] = coverage[i] * fade[now + 255 - times[i]];
      }
      mask.putImageData(pixels, 0, 0);
      ctx.globalCompositeOperation = "copy";
      ctx.drawImage(mask.canvas, 0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-in";
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(
        photo,
        (toX(0) * canvas.width) / W,
        (toY(0) * canvas.height) / H,
        ((toX(2000) - toX(0)) * canvas.width) / W,
        ((toY(1333) - toY(0)) * canvas.height) / H
      );
      ctx.imageSmoothingEnabled = false;
    },
    remove() {
      canvas.remove();
      plate.style.removeProperty("--figure-opacity");
    },
  };
}
