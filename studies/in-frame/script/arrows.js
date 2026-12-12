// The title's arrow follows the margin down to the travelling reader.
const articleLink = $(".lead .headline", root),
  pen = $(".penArrow", articleLink);
let lastArrival;
let cancelTrace = () => {};
function inkGesture(mark) {
  if (!motionOK() || root.hasAttribute("data-tracing")) return;
  const line = $(".quill", mark),
    tip = $(".nib", mark);
  for (const el of [line, tip]) el.getAnimations().forEach((a) => a.cancel());
  artistMotion(
    line,
    [
      { strokeDasharray: "1", strokeDashoffset: 0 },
      { strokeDasharray: "1", strokeDashoffset: 0.65, offset: 0.26 },
      { strokeDasharray: "1", strokeDashoffset: 0 },
    ],
    268,
    { easing: "cubic-bezier(.27,.02,.2,1)" }
  );
  artistMotion(
    tip,
    [
      { transform: "translateX(0) scale(1)" },
      { transform: "translateX(-22px) scale(.74)", offset: 0.25 },
      { transform: "translateX(3px) scale(1.05)", offset: 0.74 },
      { transform: "translateX(0) scale(1)" },
    ],
    268,
    { easing: "cubic-bezier(.27,.02,.2,1)" }
  );
}
watch(articleLink, () => {
  if (!readingNow()) inkGesture(pen);
});
function carryArrow(opening) {
  cancelTrace();
  if (!motionOK() || reader.scrollTop > 1 || closeup) return;
  // Measure both resting places. Invisible marks still reserve their width.
  const base = page.getBoundingClientRect();
  const head = $(".lead h1", root).getBoundingClientRect();
  const lead = $(".pull", root).getBoundingClientRect();
  const a = pen.getBoundingClientRect(),
    b = walker.getBoundingClientRect();
  if (!a.width) return;
  const x = a.left - base.left + a.width * 0.06,
    y = a.top - base.top + a.height * 0.5;
  const w = a.width * 0.855,
    h = 17;
  const gap = (head.bottom + lead.top) * 0.5 - base.top;
  const margin = Math.max(6, lead.left - base.left - 13);
  const reach = clamp(w * 0.64, 8, 24);
  if (b.width && b.height)
    lastArrival = { x: b.left - base.left + b.width * 0.5, y: b.top - base.top + 4 };
  if (!lastArrival) return;
  const end = lastArrival.x,
    bottom = lastArrival.y;
  const via = Math.max(gap + 16, lane.getBoundingClientRect().top - base.top - 4);
  const route = [
    "M",
    x,
    y + 1,
    "C",
    x + w * 0.31,
    y - 1,
    x + w * 0.72,
    y - 1,
    x + w,
    y,
    "C",
    x + w + reach,
    y + 1,
    x + w + reach,
    gap,
    x + w - 2,
    gap,
    "H",
    margin + 11,
    "Q",
    margin,
    gap,
    margin,
    gap + 11,
    "V",
    Math.min(lastArrival.via || via, bottom - 18),
    "C",
    margin,
    bottom - 4,
    end,
    bottom - h,
    end,
    bottom,
  ].join(" ");
  if (b.width) lastArrival.via = via;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.ariaHidden = true;
  svg.classList.add("traceArrow");
  svg.innerHTML =
    '<path class="thread"/><path class="turnNib" d="M-11 -10Q-6 -4 0 0Q-7 4 -12 10"/>';
  const stroke = svg.firstChild,
    nib = svg.lastChild;
  setSVG(stroke, "d", route);
  page.append(svg);
  root.dataset.tracing = "";
  const len = stroke.getTotalLength(),
    total = clamp(242 + len * 0.34, 313, 442);
  let frame = 0;
  const start = performance.now();
  function endTrace() {
    cancelAnimationFrame(frame);
    svg.remove();
    delete root.dataset.tracing;
    cancelTrace = () => {};
  }
  cancelTrace = endTrace;
  function trace(now) {
    const t = clamp((now - start) / total);
    if (t >= 1 || !motionOK() || reader.scrollTop > 1 || readingNow() !== opening || closeup)
      return endTrace();
    const f = smooth(opening ? t : 1 - t);
    const at = mix(w, len, f);
    svg.style.opacity = String(1 - phase(f, 0.93, 1));
    const point = stroke.getPointAtLength(at),
      prev = stroke.getPointAtLength(at - 2.5);
    const angle = (Math.atan2(point.y - prev.y, point.x - prev.x) * 180) / Math.PI;
    const tail = Math.min(at, mix(w, h, f) + Math.sin(f * Math.PI) * Math.min(49, len * 0.134));
    const scale = mix(w, h, f) / 41;
    setSVG(stroke, "stroke-dasharray", tail + " " + (len + 2));
    setSVG(stroke, "stroke-dashoffset", tail - at);
    setSVG(stroke, "stroke-width", Math.max(1.65, scale * 3.1));
    tr(nib, shift(point.x, point.y) + " rotate(" + angle + ") scale(" + scale + ")");
    frame = requestAnimationFrame(trace);
  }
  trace(start);
}
window.addEventListener("resize", () => cancelTrace(), { passive: true });
