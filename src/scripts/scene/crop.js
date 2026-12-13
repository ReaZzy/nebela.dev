// Source-space framing. Leave space for the subject below the waterline.
// The tall walls on the coast and glacier are allowed to rise beside the text.
export function framingFor(
  root,
  place,
  W,
  altitude,
  baseline = root.getBoundingClientRect().bottom
) {
  const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
  const {
    id,
    frame: [minSpan, pivot, focus, near, far, top],
  } = place;
  // Expand uses the same horizontal crop and raises the foreground.
  // Use the viewport for the camera, even on a long scrolling profile.
  const expanded = root.matches(".archive > .land, .profile > .land");
  const camera = expanded ? Math.min(altitude, window.innerHeight) : altitude;
  const broad = W / camera;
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
      baseline - field.getBoundingClientRect().bottom,
      field.querySelector(".rail") ? altitude - measure : altitude
    )
  );
  const depth = expanded
    ? Math.min(camera * (0.66 - 0.18), available * 0.9)
    : available - clamp(altitude * 0.091, 52, 100);
  let bottom = clamp(focus + Math.max(depth, 75) / scale, near, far);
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
