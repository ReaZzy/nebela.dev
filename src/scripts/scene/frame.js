import { clamp, phase, mix, interp } from "./math.js";
// The routes and weather are drawn in 2000 × 1333 reference coordinates.
// Return to native pixels exactly once, including for the 1616 × 1080 glacier.
// A single scale maps *both* axes. Outside the negative the sheet is transparent.
function project(pic, W, H, x0, span, bottom) {
  const scale = pic.naturalWidth / 2000;
  const sw = span * scale,
    sh = (sw * H) / W;
  const sx = x0 * scale,
    sy = (bottom * pic.naturalHeight) / 1333 - sh;
  const dx = W / span,
    dy = (dx * (2000 * pic.naturalHeight)) / (1333 * pic.naturalWidth);
  const toX = (v) => (v - x0) * dx;
  const toY = (v) => H + (v - bottom) * dy;
  const fromX = (x) => x / dx + x0;
  const fromY = (y) => (y - H) / dy + bottom;
  return {
    pic,
    matte: pic.mask,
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

function composition(cfg, pic, W, altitude, crop, u) {
  const { x, span, H, bottom, available } = crop;
  const frame = project(pic, W, H, x, span, bottom);
  const { toY, fromX, left, right } = frame;
  const ice = cfg.id === "glacier";
  const land = document.querySelector(".land").getBoundingClientRect();
  const fieldEl = document.querySelector(".field");
  const field = fieldEl.getBoundingClientRect();
  const obstacles = document.body.classList.contains("cover")
    ? [...fieldEl.querySelectorAll(".read, .place, .rail")]
    : [fieldEl.querySelector(".profile-footer") || fieldEl.querySelector("main")].filter(Boolean);
  const room = obstacles
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.height > 0)
    .map((r) => [
      Math.floor(r.left - land.left - 24 * u),
      Math.ceil(r.right - land.left + 24 * u),
      Math.ceil(r.bottom - land.bottom + H + 103 * u),
    ]);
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
  const strength = (px, py) => {
    if (px < left || px > right || py < top) return 0;
    const i = px | 0;
    let a = overhead ? mix(1, phase(altitude - H + py, 0, bank), overhead) : 1;
    if (ice && fromX(px) < 573 && py < iceFog[i]) a *= phase(py, top, iceFog[i]);
    if (py < fog[i] + feather) a *= mix(edge[i], 1, phase(py, fog[i], fog[i] + feather));
    return a;
  };
  return { ...frame, room, strength, altitude, caption: altitude - available };
}

export { composition };
