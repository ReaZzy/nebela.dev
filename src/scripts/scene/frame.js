import { places } from "../../content/terrain";
import { clamp, phase, mix } from "./math.js";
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
  // Mobile controls share the transparent top of the scene. Keep a full stride below them.
  const available = Math.max(
    90,
    Math.min(
      root.clientHeight,
      root.getBoundingClientRect().bottom -
        document.querySelector(".field").getBoundingClientRect().bottom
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
  const room = [[0, W, H - available + 109 * u]];
  const ceiling = H - available;
  const quiet = Math.min(W * 0.42, 510);
  const bleed = clamp(Math.min(available * 0.395, altitude * 0.163), 63, 201);
  // A generous penumbra follows the column instead of drawing a rectangle
  // round it. Natural relief is visible on the sides of large displays.
  const width = clamp(W * 0.21, 111, 510);
  const sides = Float32Array.from({ length: W + 1 }, (_, i) =>
    quiet ? phase(Math.abs(i - W * 0.5), quiet - 13, quiet + width) : 1
  );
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
  const rootHeight = root.clientHeight;
  const strength = (px, py) => {
    if (px < left || px > right || py < top) return 0;
    const i = px | 0,
      side = sides[i];
    let a = overhead ? mix(1, phase(altitude - H + py, 0, bank), overhead) : 1;
    if (ice && fromX(px) < 573 && py < iceFog[i]) a *= phase(py, top, iceFog[i]);
    if (py < ceiling + bleed) {
      const softness = phase(
        py,
        ceiling - bleed * (0.23 + side),
        ceiling + bleed * (1 - 0.46 * side)
      );
      const valley = 0.022 + 0.978 * side;
      a *= mix(valley, 1, softness);
    }
    return a * phase(py, H - rootHeight, H - rootHeight + Math.min(70, available * 0.26));
  };
  return { ...frame, room, strength, altitude };
}

export { framingFor, composition };
