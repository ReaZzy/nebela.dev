import type { Place } from "./types.ts";
// Safari clips fixed backdrops at the toolbar. Give the document real foreground
// beyond that edge only on short, portrait phone pages. Never lock a longer page.
export function fitPhoneScene() {
  const body = document.body;
  const phone =
    body.matches(".cover, .archive, .profile, .lost") &&
    CSS.supports("-webkit-touch-callout", "none") &&
    matchMedia(
      "(pointer: coarse) and (orientation: portrait) and (max-width: 500px) and (display-mode: browser)"
    ).matches;
  const viewport = window.visualViewport;
  const height = viewport?.height ?? innerHeight;
  // Safari's compact and expanded toolbars cover different amounts of the
  // document. Paint the rest of the screen without resizing the content.
  let extra = 0;
  if (phone && (!viewport || viewport.scale === 1)) {
    const top = parseFloat(getComputedStyle(body).getPropertyValue("--safe-top")) || 0;
    extra = Math.max(0, Math.ceil(screen.height - body.clientHeight - top));
  }
  if (extra) {
    // A page can overflow the viewport but still end above the screen edge.
    const mode = body.clientHeight > height + 1 ? "scroll" : "";
    if (body.dataset.glass !== mode) body.dataset.glass = mode;
    body.style.setProperty("--glass", extra + "px");
  } else {
    body.removeAttribute("data-glass");
    body.style.removeProperty("--glass");
  }
}

// Source-space framing. Leave space for the subject below the waterline.
// The tall walls on the coast and glacier are allowed to rise beside the text.
export function framingFor(
  root: HTMLElement,
  place: Pick<Place, "id" | "frame">,
  W: number,
  altitude: number,
  baseline = root.getBoundingClientRect().bottom
) {
  const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
  const {
    id,
    frame: [minSpan, pivot, focus, near, far, top],
  } = place;
  // Expand uses the same horizontal crop and raises the foreground.
  // Use the viewport for the camera, even on a long scrolling profile.
  const expanded = root.matches(".archive > .land, .profile > .land");
  const glass = parseFloat(document.body.style.getPropertyValue("--glass")) || 0;
  altitude -= glass;
  const camera = expanded ? Math.min(altitude, window.innerHeight) : altitude;
  const broad = W / camera;
  let span = clamp((2000 * broad) / 1.48, minSpan, 2000);
  // Keep the entire gull or crop it out. Never split the wing at the bezel.
  if (id === "water" && span < 2000 && (2000 - span) * pivot < 290)
    span = broad > 1.31 ? 2000 : 1515;
  // Wide screens see the full width of the negative. A natural crop
  // at the top is preferable to a stretched print or vertical side seams.
  // Only 405 source rows remain below the coastal swimming lane. Keep
  // the swimmer above Safari and the boat in frame on this tighter crop.
  if (glass && id === "cliff") span = Math.min(span, (405 * W) / (glass + 44));
  const x = Math.min((2000 - span) * pivot, glass && id === "cliff" ? 320 : Infinity);
  const scale = W / span;
  // Reserve the original N5 caption height even when the headline is short.
  const field = document.querySelector(".field")!;
  const measure = Math.min(altitude * 0.67, altitude * 0.4 + 174);
  const available = Math.max(
    90,
    Math.min(
      baseline - glass - field.getBoundingClientRect().bottom,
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
  // Reveal the next rows of the photograph without stretching the mountain.
  bottom = Math.min(1333, bottom + glass / scale);
  return { x, span, bottom, H: H + glass, available: available + glass, top };
}
