import { draw, clamp, beat, phase, round } from "./math.js";
import { W, H, vista, vapor, costume, u, direction, map, progress } from "./engine.js";
import { inWater } from "./terrain.js";
function boot() {
  const overlay = draw(W, H).canvas,
    ctx = overlay.getContext("2d");
  overlay.className = "opening";
  vista.insertBefore(overlay, vapor);
  const dpi = Math.min(2, window.devicePixelRatio || 1);
  overlay.width = Math.round(W * dpi);
  overlay.height = Math.round(H * dpi);
  ctx.scale(dpi, dpi);
  const reloaded = document.documentElement.hasAttribute("data-reload");
  function land(age, height) {
    if (reloaded) {
      const settle = phase(age, 0, 0.16);
      costume.style.scale = "";
      costume.style.translate = "0 " + round((settle - 1) * u * height) + "px";
      costume.style.rotate = "";
      return;
    }
    const fall = clamp(age / 0.09);
    const press = beat(age, 0.08, 0.115, 0.115, 0.165);
    const spring = beat(age, 0.12, 0.16, 0.16, 0.2);
    const stretch = 0.06 * Math.sin(Math.PI * fall) - 0.11 * press + 0.035 * spring;
    const s = phase(age, 0, 0.06);
    costume.style.scale = round(s * (1 - 0.54 * stretch)) + " " + round(s * (1 + stretch));
    costume.style.translate = "0 " + round((fall * fall - 1) * u * height) + "px";
    costume.style.rotate = round(direction * (5 * (fall - 1) + 2.5 * press)) + "deg";
  }

  // Construct one inexpensive greyscale plate from the live print and blend
  // directly into full color while the plate fades in over the preview.
  const w = Math.min(W, 640);
  const h = Math.max(1, Math.ceil((w * H) / W));
  const plate = draw(w, h);
  plate.drawImage(map.print, 0, 0, w, h);
  const frame = plate.getImageData(0, 0, w, h);
  const pixels = frame.data;
  for (let k = 0; k < pixels.length; k += 4) {
    if (!pixels[k + 3]) continue;
    const grey = Math.round(pixels[k] * 0.26 + pixels[k + 1] * 0.64 + pixels[k + 2] * 0.1);
    pixels[k] = pixels[k + 1] = pixels[k + 2] = grey;
  }
  plate.putImageData(frame, 0, 0);

  function refresh(age) {
    land(age, reloaded ? 4 : inWater(progress * W) ? 10 : 22);
    const color = phase(age, 0, 0.1);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    if (color < 1) {
      ctx.globalAlpha = 1 - color;
      ctx.drawImage(plate.canvas, 0, 0, W, H);
    }
    if (color > 0) {
      // Sum complementary premultiplied weights to keep translucent
      // edges steady as the full-resolution ink replaces the screen.
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = color;
      ctx.drawImage(map.print, 0, 0, W, H);
    }
    ctx.restore();
  }

  return {
    refresh,
    finish() {
      overlay.remove();
      costume.style.scale = costume.style.translate = costume.style.rotate = "";
    },
  };
}

export { boot };
