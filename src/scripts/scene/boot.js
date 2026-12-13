import { draw, clamp, beat, phase, round } from "./math.js";
import { W, H, vista, vapor, costume, u, direction, nightInk, map, progress } from "./engine.js";
import { grain } from "./print.js";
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

  // Develop the ridge like an e-ink screen: strong marks settle first in
  // discrete halftone steps, then bloom into full-resolution color.
  const w = Math.min(W, 800, Math.round(Math.sqrt((320000 * W) / H)));
  const h = Math.max(1, Math.ceil((w * H) / W));
  const plate = draw(w, h);
  plate.drawImage(map.print, 0, 0, w, h);
  const frame = plate.getImageData(0, 0, w, h);
  const pixels = frame.data;
  const dark = nightInk();
  const paper = dark ? 24 : 247;
  const ink = dark ? 219 : 32;
  const tone = new Uint8ClampedArray(w * h);
  const timing = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const k = i * 4;
      if (!pixels[k + 3]) continue;
      const luma = pixels[k] * 0.26 + pixels[k + 1] * 0.64 + pixels[k + 2] * 0.1;
      const density = clamp((luma - paper) / (ink - paper));
      const dot = grain[(x & 3) + 4 * (y & 3)];
      // Strong marks settle first, followed by finer, interleaved dots.
      timing[i] = Math.round(10 * (0.5 + dot) + 5 * (1 - density));
      const grey = Math.round(paper + (ink - paper) * (0.1 + 0.45 * density));
      const depth = Math.round(clamp(density + dot / 4) * 4) / 4;
      tone[i] = Math.round(paper + (ink - paper) * depth);
      pixels[k] = pixels[k + 1] = pixels[k + 2] = grey;
    }
  }
  plate.putImageData(frame, 0, 0);
  let previous = -1;
  function refresh(age) {
    land(age, reloaded ? 5 : inWater(progress * W) ? 12 : 30);
    // Refresh in discrete ink steps, independent of the display frame rate.
    const step = Math.floor(16 * phase(age, 0.02, 0.26));
    const color = phase(age, 0.18, 0.38);
    if (step === previous && !color) return;
    if (step !== previous && color < 1) {
      for (let i = 0; i < timing.length; i++) {
        if (timing[i] < previous || timing[i] >= step) continue;
        const k = i * 4;
        pixels[k] = pixels[k + 1] = pixels[k + 2] = tone[i];
      }
      plate.putImageData(frame, 0, 0);
      previous = step;
    }
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    if (color < 1) {
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = 1 - color;
      ctx.drawImage(plate.canvas, 0, 0, W, H);
    }
    if (color > 0) {
      // Sum complementary premultiplied weights to keep translucent
      // edges steady as the full-resolution ink replaces the screen.
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = color;
      ctx.imageSmoothingEnabled = true;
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
