import { draw, clamp, beat, phase, round } from "./math.js";
import { W, H, vista, vapor, costume, u, direction, nightInk, map, progress } from "./engine.js";
import { grain } from "./print.js";
import { inWater, surfaceAt } from "./terrain.js";
function boot(reloading) {
  const overlay = draw(W, H).canvas,
    ctx = overlay.getContext("2d"),
    extra = 0;
  overlay.className = "opening";
  vista.insertBefore(overlay, vapor);
  const dpi = Math.min(2, window.devicePixelRatio || 1);
  overlay.width = Math.round(W * dpi);
  overlay.height = Math.round(H * dpi);
  ctx.scale(dpi, dpi);
  function land(age, height) {
    const fall = clamp(age / 0.138);
    const press = beat(age, 0.123, 0.172, 0.172, 0.26);
    const spring = beat(age, 0.181, 0.261, 0.261, 0.352);
    const stretch = 0.08 * Math.sin(Math.PI * fall) - 0.14 * press + 0.044 * spring;
    const s = phase(age, 0, 0.084);
    costume.style.scale = round(s * (1 - 0.54 * stretch)) + " " + round(s * (1 + stretch));
    costume.style.translate = "0 " + round((fall * fall - 1) * u * height) + "px";
    costume.style.rotate = round(direction * (7 * (fall - 1) + 3 * press)) + "deg";
  }

  let impressions;
  function electronicPaper(plate, inverse) {
    const { width: w, height: h } = plate.canvas;
    const frame = plate.getImageData(0, 0, w, h),
      p = frame.data;
    const dark = nightInk();
    const [black, white] = [16, 189];
    for (let x = 0; x < w; x++) {
      for (let y = 0; y < h; y++) {
        const i = 4 * (y * w + x);
        if (!p[i + 3]) continue;
        // A low-resolution, stationary screen. Adjacent exposures never
        // boil and the paper fibres stay put as the pixels flip.
        const grainAtPixel = grain[(x & 3) + 4 * (y & 3)];
        const value = (p[i] * 0.26 + p[i + 1] * 0.64 + p[i + 2] * 0.1 - black) / (white - black);
        const steps = inverse ? 1 : 3;
        const luma = Math.round(steps * clamp(value + grainAtPixel * (0.78 / steps))) / steps;
        const tone = inverse ? 1 - luma : luma;
        const level = dark ? 22 + (inverse ? 146 : 187) * tone : 67 + (inverse ? 145 : 171) * tone;
        p[i] = level;
        p[i + 1] = level + 3;
        p[i + 2] = level - 1;
      }
    }
    plate.putImageData(frame, 0, 0);
    return plate.canvas;
  }
  function paperPasses() {
    const w = Math.min(1512, Math.round(W * 0.91)),
      h = Math.ceil((w * H) / W);
    return [true, false].map((inverse) => {
      const plate = draw(w, h);
      plate.drawImage(map.print, 0, 0, w, h);
      return electronicPaper(plate, inverse);
    });
  }
  function refresh(age) {
    ctx.clearRect(0, -extra, W, H + extra);
    const wet = inWater(progress * W);
    land(age, wet ? 12 : 36);
    if (age < 0.016) return;
    const half = W / 2;
    const level = wet ? surfaceAt(progress * W) : 0;
    const reach = wet ? Math.hypot(half, 1.8 * Math.max(level, H - level)) : half;
    const trace = Math.ceil(half * phase(age, 0.055, 0.326));
    ctx.save();
    // Replay the heel strike and staggered reveal on reload, but paint
    // directly in the final palette without the two e-ink exposures.
    if (!reloading) {
      impressions ??= paperPasses();
      ctx.imageSmoothingEnabled = false;
    }
    const row = Math.max(3, Math.round(H / 42));
    const levels = reloading ? [map.print] : [...impressions, map.print];
    for (let j = 0; j < levels.length; j++) {
      ctx.save();
      ctx.beginPath();
      for (let y = 0, i = 0; y < H; y += row, i++) {
        // Reveal the same stationary print from both edges. On water the
        // fronts curve around the waterline and meet in the middle.
        const stagger = wet ? 0 : (y / H) * 0.055;
        const scan = age - j * 0.064 - stagger - (i % 4) * 0.005;
        const r = reach * phase(scan, 0, wet ? 0.34 : 0.29);
        const d = wet ? (Math.min(H, y + row * 0.5) - level) * 1.8 : 0;
        const spread = Math.ceil(Math.sqrt(Math.max(0, r * r - d * d)));
        if (spread >= half) ctx.rect(0, y, W, row);
        else if (spread > 0) {
          ctx.rect(0, y, spread, row);
          ctx.rect(W - spread, y, spread, row);
        }
      }
      ctx.clip();
      ctx.clearRect(0, 0, W, H);
      ctx.imageSmoothingEnabled = levels[j] === map.print;
      if (!reloading && j === 0) ctx.globalAlpha = 0.61;
      ctx.drawImage(levels[j], 0, 0, W, H);
      ctx.restore();
    }
    if (!wet && trace > 0) {
      ctx.strokeStyle = nightInk() ? "#a4f6b6" : "#116939";
      ctx.lineWidth = 1.35;
      ctx.lineJoin = "round";
      ctx.globalAlpha = 1 - phase(age, 0.28, 0.46);
      ctx.beginPath();
      let tracing = false;
      for (let x = 0; x < W; x++) {
        if (x === trace && trace < half) {
          tracing = false;
          x = W - trace;
        }
        const y = map.edge[x];
        if (inWater(x) || map.strength(x, y) < 0.75 || y < 0) {
          tracing = false;
          continue;
        }
        if (tracing) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        tracing = true;
      }
      ctx.stroke();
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
