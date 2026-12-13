const fullTurn = 2 * Math.PI,
  mix = (a, b, t) => a + (b - a) * t,
  smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
const phase = (v, a, b) => smooth((v - a) / (b - a)),
  beat = (v, a, b, c, d) => phase(v, a, b) * (1 - phase(v, c, d));
const out = (t) => 1 - (1 - clamp(t)) ** 3,
  soft = (t) => {
    t = clamp(t);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };
const spring = (a, b, k, dt) => mix(a, b, 1 - Math.exp(-k * dt)),
  wave = (t, hz = 1) => Math.sin(fullTurn * t * hz);
const fract = (x) => x - Math.floor(x),
  rand = (k) => fract(Math.sin(k * 614.717 + 1.492) * 15473.75),
  round = (n) => Math.round(n * 100) / 100;
const setSVG = (el, attr, val) => {
  if (el && el.getAttribute(attr) !== String(val)) el.setAttribute(attr, val);
};
const tr = (el, t) => setSVG(el, "transform", t);
const xy = (x, y) => round(x) + " " + round(y);
const shift = (x, y) => "translate(" + round(x) + " " + round(y) + ")";
const rot = (a, x, y) => "rotate(" + round(a) + " " + x + " " + y + ")";
const setAlpha = (node, n) => {
  node.style.opacity = String(Math.round(n * 1000) / 1000);
};
function draw(internalW, internalH, willReadFrequently = true) {
  if (typeof document === "undefined")
    return new OffscreenCanvas(internalW, internalH).getContext("2d", { willReadFrequently });
  const el = document.createElement("canvas");
  el.width = internalW;
  el.height = internalH;
  return el.getContext("2d", { willReadFrequently });
}
const clamp = (x, low = 0, high = 1) => Math.min(high, Math.max(low, x));
function interp(r, x) {
  if (x <= r[0][0]) return r[0][1];
  if (x >= r.at(-1)[0]) return r.at(-1)[1];
  let low = 0,
    high = r.length - 1;
  while (high - low > 1) {
    const mid = (low + high) >> 1;
    if (r[mid][0] < x) low = mid;
    else high = mid;
  }
  const [a, b] = r[low],
    [c, d] = r[high];
  return mix(b, d, (x - a) / (c - a));
}

export {
  clamp,
  mix,
  fract,
  draw,
  smooth,
  phase,
  out,
  beat,
  soft,
  round,
  setAlpha,
  spring,
  wave,
  fullTurn,
  tr,
  rand,
  shift,
  rot,
  interp,
  setSVG,
  xy,
};
