import type { ScreenData } from "./types.ts";
import { draw, clamp, beat, phase, round } from "./math.ts";
import { W, H, costume, u, direction, map, progress } from "./engine.ts";
import { inWater } from "./terrain.ts";
function boot({ frame, offsets, marks }: ScreenData) {
  const overlay = document.createElement("canvas");
  const ctx = overlay.getContext("2d")!;
  overlay.className = "opening";
  const ink = map.print;
  ink.after(overlay);
  ink.style.opacity = "0";
  const dpi = Math.min(2, window.devicePixelRatio || 1);
  overlay.width = Math.round(W * dpi);
  overlay.height = Math.round(H * dpi);
  ctx.scale(dpi, dpi);
  const reloaded = document.documentElement.hasAttribute("data-reload");
  function land(age: number, height: number) {
    if (reloaded) {
      const settle = phase(age, 0, 0.2);
      costume.style.scale = "";
      costume.style.translate = "0 " + round((settle - 1) * u * height) + "px";
      costume.style.rotate = "";
      return;
    }
    const fall = clamp(age / 0.125);
    const press = beat(age, 0.11, 0.155, 0.155, 0.23);
    const spring = beat(age, 0.165, 0.235, 0.235, 0.32);
    const stretch = 0.08 * Math.sin(Math.PI * fall) - 0.14 * press + 0.044 * spring;
    const s = phase(age, 0, 0.075);
    costume.style.scale = round(s * (1 - 0.54 * stretch)) + " " + round(s * (1 + stretch));
    costume.style.translate = "0 " + round((fall * fall - 1) * u * height) + "px";
    costume.style.rotate = round(direction * (7 * (fall - 1) + 3 * press)) + "deg";
  }

  const plate = draw(frame.width, frame.height);
  const pixels = frame.data;
  let previous = -1;
  function refresh(age: number) {
    land(age, reloaded ? 5 : inWater(progress * W) ? 12 : 30);
    // Refresh in discrete ink steps, independent of the display frame rate.
    const step = Math.floor(16 * phase(age, 0.02, 0.26));
    const color = phase(age, 0.18, 0.38);
    if (step === previous && !color) return;
    if (step !== previous && color < 1) {
      // Catch up at any refresh rate. Each dot is updated exactly once.
      for (let i = offsets[Math.max(previous, 0)]; i < offsets[step]; i++) {
        const k = (marks[i] >>> 8) * 4;
        pixels[k] = pixels[k + 1] = pixels[k + 2] = marks[i] & 255;
      }
      plate.putImageData(frame, 0, 0);
      previous = step;
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(plate.canvas, 0, 0, W, H);
    }
    // Complementary weights, blended in the isolated print. Both impressions
    // stay on their original grids throughout the colour change.
    if (color > 0) {
      overlay.style.opacity = String(1 - color);
      ink.style.opacity = String(color);
    }
  }

  return {
    refresh,
    finish() {
      overlay.remove();
      ink.style.opacity = "";
      costume.style.scale = costume.style.translate = costume.style.rotate = "";
    },
  };
}

export { boot };
