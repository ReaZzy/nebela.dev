import type { Crop, Size, Decoded } from "./types.ts";
import { clamp, phase, mix, interp } from "./math.ts";
// The routes and weather are drawn in 2000 × 1333 reference coordinates.
// Return to native pixels exactly once, including for the 1616 × 1080 glacier.
// A single scale maps *both* axes. Outside the negative the sheet is transparent.
function project(
  pic: Size,
  W: number,
  { H, x: x0, span, bottom }: Pick<Crop, "x" | "H" | "span" | "bottom">
) {
  const scale = pic.width / 2000;
  const sw = span * scale,
    sh = (sw * H) / W;
  const sx = x0 * scale,
    sy = (bottom * pic.height) / 1333 - sh;
  const dx = W / span,
    dy = (dx * (2000 * pic.height)) / (1333 * pic.width);
  const toX = (v: number) => (v - x0) * dx;
  const toY = (v: number) => H + (v - bottom) * dy;
  const fromX = (x: number) => x / dx + x0;
  const fromY = (y: number) => (y - H) / dy + bottom;
  return {
    W,
    H,
    sx,
    sy,
    sw,
    sh,
    toX,
    toY,
    fromX,
    fromY,
    left: Math.max(0, toX(0)),
    right: Math.min(W, toX(2000)),
  };
}

function composition({ cfg, pic, matte, W, altitude, crop, field }: Decoded) {
  const { H, available } = crop;
  // The native mask defines the surveyed coordinate system, including on cached runs.
  const frame = project(matte ?? pic, W, crop);
  const { toY, fromX, left, right } = frame;
  const ice = cfg.id === "glacier";
  // A continuous bank of mist follows the relief and dissolves towards
  // the type. The upper ridgeline remains visible through it. Never cut
  // holes around individual controls or resize one axis of the photograph.
  const textFloor = H - available;
  const feather = clamp(available * 0.65, 94, 274);
  const reach = clamp(W * 0.19, 96, 329);
  const edge = new Float32Array(W + 1);
  const fog = new Float32Array(W + 1);
  for (let i = 0; i <= W; i++) {
    const side = phase(Math.max(field.left - i, i - field.right), -reach * 0.05, reach);
    const sourceX = fromX(i);
    const slope =
      (interp(cfg.ridge, sourceX - 147) + interp(cfg.ridge, sourceX + 147)) * 0.5 - cfg.frame[2];
    const lift = clamp(slope * 0.00062, -0.13, 0.14);
    fog[i] = textFloor + feather * (-0.195 + lift - 0.42 * side);
    edge[i] = 0.027 + 0.49 * side;
  }
  // The left column of ice extends beyond the source. Scatter its light
  // back into the paper along the diagonal of the wall, never a flat cap.
  const iceFog = ice
    ? Float32Array.from({ length: W + 1 }, (_, i) => toY(251 + 185 * phase(fromX(i), 540, 0)))
    : null;
  const top = toY(0);
  // If the photograph fills the height of the screen, let the ink disperse
  // at the upper edge. Keep lower skylines fully opaque at their true edge.
  const crestY = altitude - H + toY(crop.top);
  const overhead = phase(crestY, 42, -38);
  const bank = Math.min(202, altitude * 0.27);
  const strength = (px: number, py: number) => {
    if (px < left || px > right || py < top) return 0;
    const i = px | 0;
    let a = overhead ? mix(1, phase(altitude - H + py, 0, bank), overhead) : 1;
    if (ice && fromX(px) < 573 && iceFog && py < iceFog[i]) a *= phase(py, top, iceFog[i]);
    if (py < fog[i] + feather) a *= mix(edge[i], 1, phase(py, fog[i], fog[i] + feather));
    return a;
  };
  return { ...frame, pic, matte, strength, caption: altitude - available };
}

export { composition, project };
