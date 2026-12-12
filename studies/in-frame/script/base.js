const root = $("#draft"),
  sign = $(".sign", root),
  vista = $(".vista", root),
  ridgeFill = $("#slope", root);
const page = $(".page", root),
  leaf = $(".leaf", root),
  voice = $("#sceneName"),
  invitation = $("#invitation"),
  placeName = $("#placeName"),
  near = $("#near"),
  halt = $("#halt");
const avatar = $("#passer"),
  costume = $("#costume"),
  flip = $("#flip");
const inkLayer = $("#outside"),
  cueLayer = $("#inside"),
  vapor = $("#vapor"),
  vap = vapor.getContext("2d");
const bg = inkLayer.getContext("2d"),
  fg = cueLayer.getContext("2d");
const printButtons = $$(".printPhoto", root),
  framer = $("#composeShot"),
  shotcard = $("#shotcard"),
  back = $("#returnMark");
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
const isUp = () => sheet.dataset.page === "writing",
  readingNow = () => sheet.dataset.page === "essay";
const nightInk = () => !root.classList.contains("light");
const active = () => !isPaused && !document.hidden;
const motionOK = () => !isPaused;
let kind = "travel",
  rig,
  pick = 0,
  map = null,
  closeup = false,
  isPaused = reduced.matches,
  beforeReading = null;
let startTime = 0,
  time = 0,
  progress = 0.165,
  direction = 1,
  goal = 0.36,
  drive = 0,
  footCycle = 0,
  restUntil = 0.95,
  arrive = -10,
  trailNo = 0;
let targetX = null,
  lookX = 0,
  lookY = 0,
  focusAt = -99,
  focusX = 0.47,
  focusY = 0.47,
  interest = false,
  wind = 0;
let lift = 0,
  shutter = -8,
  cue = -10,
  frameAim = 0;
let typed = 0,
  manualAt = -40,
  typedAt = -40,
  sourceWords = "",
  customLine = "";
let W = 0,
  H = 0,
  u = 1,
  fxHeight = 0,
  ctxTop = 0,
  groundY = 0,
  drawId = 0;
let holdAt = -50,
  pressed = false,
  travelOut = 0,
  peekLevel = 0;
let jumpAt = -20,
  speedUp = 0,
  hopHeight = 0,
  landed = -20,
  turnStart = -5,
  turnSign = 1,
  coatSwap = null;
let touchOrigin = null;
const fact = roles.map((r) => r[0]);
const setSVG = (el, attr, val) => {
  if (el) el.setAttribute(attr, val);
};
const tr = (el, t) => setSVG(el, "transform", t);
const shift = (x, y) => "translate(" + round(x) + " " + round(y) + ")";
const rot = (a, x, y) => "rotate(" + round(a) + " " + x + " " + y + ")";
const artistMotion = (e, f, m, opts = {}) => {
  if (!motionOK() || !e) return null;
  return e.animate(f, { duration: m, easing: "cubic-bezier(.22,.82,.22,1)", ...opts });
};
const ctrlKeys = $$(".kinds button", root);
const labels = {
  travel: "Hold to look ahead. Release to walk. Walk to either edge to change places.",
  photo: "Open the camera",
  rain: "Hold for a gust or swipe to blow him over.",
  run: "Tap to jump. Hold to run faster.",
  code: "Write a line on the ridge",
  rest: "Tap to watch the sunset. Drag or use the arrow keys to move the sun.",
};
const setAlpha = (node, n) => {
  node.style.opacity = String(Math.round(n * 1000) / 1000);
};
const rectLocal = (el, ref = page) => {
  const a = el.getBoundingClientRect(),
    b = ref.getBoundingClientRect();
  return {
    x: a.left - b.left + a.width / 2,
    y: a.top - b.top + a.height / 2,
    w: el.offsetWidth || a.width,
    h: el.offsetHeight || a.height,
  };
};
const status = $("#shotStatus"),
  say = (s) => {
    status.textContent = s;
  };
const frozen = () => !motionOK() && !reel;
let dt = 0;
