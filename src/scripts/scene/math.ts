const fullTurn = 2 * Math.PI,
  mix = (a: number, b: number, t: number) => a + (b - a) * t,
  smooth = (x: number) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
const phase = (v: number, a: number, b: number) => smooth((v - a) / (b - a)),
  beat = (v: number, a: number, b: number, c: number, d: number) =>
    phase(v, a, b) * (1 - phase(v, c, d));
const out = (t: number) => 1 - (1 - clamp(t)) ** 3,
  soft = (t: number) => {
    t = clamp(t);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };
const spring = (a: number, b: number, k: number, dt: number) => mix(a, b, 1 - Math.exp(-k * dt)),
  wave = (t: number, hz = 1) => Math.sin(fullTurn * t * hz);
const fract = (x: number) => x - Math.floor(x),
  rand = (k: number) => fract(Math.sin(k * 614.717 + 1.492) * 15473.75),
  round = (n: number) => Math.round(n * 100) / 100;
const setSVG = (el: Element | null, attr: string, val: string | number) => {
  if (el && el.getAttribute(attr) !== String(val)) el.setAttribute(attr, String(val));
};
const tr = (el: Element | null, t: string) => setSVG(el, "transform", t);
const xy = (x: number, y: number) => round(x) + " " + round(y);
const shift = (x: number, y: number) => "translate(" + round(x) + " " + round(y) + ")";
const rot = (a: number, x: number, y: number) => "rotate(" + round(a) + " " + x + " " + y + ")";
const setAlpha = (node: HTMLElement | SVGElement, n: number) => {
  node.style.opacity = String(Math.round(n * 1000) / 1000);
};
function draw(internalW: number, internalH: number, willReadFrequently = true) {
  if (typeof document === "undefined")
    return new OffscreenCanvas(internalW, internalH).getContext("2d", { willReadFrequently })!;
  const el = document.createElement("canvas");
  el.width = internalW;
  el.height = internalH;
  return el.getContext("2d", { willReadFrequently })!;
}
const clamp = (x: number, low = 0, high = 1) => Math.min(high, Math.max(low, x));
function interp(r: readonly (readonly number[])[], x: number) {
  if (x <= r[0][0]) return r[0][1];
  if (x >= r.at(-1)![0]) return r.at(-1)![1];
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
