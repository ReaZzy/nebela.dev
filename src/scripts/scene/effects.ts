import type { Brush } from "./types.ts";
import { clamp } from "./math.ts";

// A wake, shadow or canopy only reaches a short distance from the actor.
// Keep a strip of the original pixel grid, with room for old splashes and
// the click marker. Slide it only when the drawing nears one of its edges.
export function effectStrip(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  top: number,
  density: number,
  scale: number
) {
  const { canvas } = ctx;
  const full = Math.floor(width * density);
  const css = width / full;
  const margin = Math.ceil(96 * scale * density);
  const strip = Math.min(full, margin * 4);
  let left = -1;
  let dirty = false;
  canvas.hidden = true;
  canvas.width = 0;
  canvas.height = height * density;
  canvas.style.height = height + "px";
  return {
    clear() {
      if (dirty) ctx.clearRect(0, -top, width, height);
      dirty = false;
    },
    begin(low: number, high = low) {
      if (dirty) return;
      dirty = true;
      const start = low * density - margin;
      const end = high * density + margin;
      const span = end - start <= strip ? strip : full;
      const fits = (left === 0 || left <= start) && (left + span === full || left + span >= end);
      if (span === canvas.width && fits) return;
      left = clamp(Math.round((start + end - span) / 2), 0, full - span);
      if (canvas.width !== span) {
        canvas.width = span;
        canvas.style.width = span * css + "px";
        ctx.lineCap = ctx.lineJoin = "round";
      }
      canvas.style.transform = "translate3d(" + left * css + "px,0,0)";
      ctx.setTransform(density, 0, 0, density, -left, top * density);
    },
    finish() {
      if (canvas.hidden === dirty) canvas.hidden = !dirty;
    },
    snapshot(target: Brush) {
      if (dirty) target.drawImage(canvas, left * css, 0, canvas.width * css, height);
    },
  };
}
