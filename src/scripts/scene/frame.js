import { places } from "../../content/terrain";
import { clamp, phase, mix, interp } from "./math.js";
import { root, u } from "./engine.js";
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

// Source-space framing. Leave space for the subject below the waterline.
// The tall walls on the coast and glacier are allowed to rise beside the text.
function framingFor(index, W, altitude) {
  const {
    id,
    frame: [minSpan, pivot, focus, near, far, top],
  } = places[index];
  const broad = W / altitude;
  let span = clamp((2000 * broad) / 1.48, minSpan, 2000);
  // Keep the entire gull or crop it out. Never split the wing at the bezel.
  if (id === "water" && span < 2000 && (2000 - span) * pivot < 290)
    span = broad > 1.31 ? 2000 : 1515;
  // Wide screens see the full width of the negative. A natural crop
  // at the top is preferable to a stretched print or vertical side seams.
  const x = (2000 - span) * pivot;
  const scale = W / span;
  // Reserve the original N5 caption height even when the headline is short.
  const field = document.querySelector(".field");
  const measure = Math.min(altitude * 0.67, altitude * 0.4 + 174);
  const available = Math.max(
    90,
    Math.min(
      root.getBoundingClientRect().bottom - field.getBoundingClientRect().bottom,
      field.querySelector(".rail") ? altitude - measure : altitude
    )
  );
  const clearance = clamp(altitude * 0.091, 52, 100);
  let bottom = clamp(focus + Math.max(available - clearance, 75) / scale, near, far);
  // Trade a little foreground for the tip of the ice or cliff on panoramic
  // displays. The swimming channel and the glacier saddle must stay in shot.
  if (id === "glacier" || id === "cliff") {
    const ice = id === "glacier";
    const summit = ice ? 65 : 87;
    const floor = ice ? 788 : 991;
    bottom = Math.min(bottom, Math.max(floor, summit + (altitude - 63) / scale));
  }
  const H = Math.ceil(
    Math.min(altitude, Math.max(altitude * 0.31, (bottom - top) * scale * 1.004 + 14))
  );
  return { x, span, bottom, H, available, top };
}

function composition(cfg, pic, W, altitude, crop) {
  const { x, span, H, bottom, available } = crop;
  const frame = project(pic, W, H, x, span, bottom);
  const { toY, fromX, left, right } = frame;
  const ice = cfg.id === "glacier";
  const field = document.querySelector(".field").getBoundingClientRect();
  const room = [[field.left - 32 * u, field.right + 32 * u, H - available + 109 * u]];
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

export { framingFor, composition };
