function interp(r, x) {
  let k = 1;
  while (k < r.length - 1 && r[k][0] < x) k++;
  let a = r[k - 1],
    b = r[k];
  return a[1] + ((x - a[0]) * (b[1] - a[1])) / (b[0] - a[0]);
}

const places = [
  {
    id: "ireland",
    detail: "sheep",
    name: "Ireland",
    line: 0.346,
    pivot: 0.74,
    peak: 0.81,
    levels: [146, 24],
    pos: 75,
    route: [0.115, 0.268, 0.46, 0.318, 0.08, 0.191, 0.41],
  },
  {
    id: "valley",
    detail: "cars",
    name: "Switzerland",
    line: 0.25,
    pivot: 0.6,
    peak: 0.62,
    levels: [171, 33],
    pos: 50,
    route: [0.14, 0.296, 0.409, 0.325, 0.216, 0.08],
  },
  {
    id: "rotorua",
    detail: "birds",
    name: "New Zealand",
    line: 0.175,
    pivot: 0.51,
    peak: 0.46,
    levels: [190, 36],
    pos: 43,
    route: [0.1, 0.271, 0.455, 0.32, 0.187, 0.091],
  },
  {
    id: "2992",
    detail: "3005",
    name: "Glacier",
    peak: 0.36,
    levels: [100, 240],
    pos: 50,
    route: [0.27, 0.395, 0.476, 0.32, 0.136, 0.254],
  },
  {
    id: "2529",
    detail: "2516",
    name: "Lake",
    peak: 0.51,
    levels: [206, 25],
    pos: 50,
    route: [0.167, 0.333, 0.461, 0.274, 0.14, 0.398],
  },
];
const alpine = [
  [0, 95],
  [11, 90],
  [20, 92],
  [37, 104],
  [42, 100],
  [57, 106],
  [66, 111],
  [86, 144],
  [92, 146],
  [95, 130],
  [110, 112],
  [115, 110],
  [121, 103],
  [136, 96],
  [144, 87],
  [151, 81],
  [169, 80],
  [175, 88],
  [179, 98],
  [185, 84],
  [191, 84],
  [195, 89],
  [201, 96],
  [207, 92],
  [214, 98],
  [217, 109],
  [223, 110],
  [230, 100],
  [244, 96],
  [250, 124],
  [252, 139],
  [260, 125],
  [268, 94],
  [276, 88],
  [286, 80],
  [297, 76],
  [305, 79],
  [315, 112],
  [323, 114],
  [329, 107],
  [335, 113],
  [339, 96],
  [348, 87],
  [355, 88],
  [365, 109],
  [373, 110],
  [382, 124],
  [390, 157],
  [395, 163],
  [410, 153],
  [433, 132],
  [450, 98],
];
const frost = [
  [0, 48],
  [80, 57],
  [168, 0],
  [199, 53],
  [189, 98],
  [186, 179],
  [192, 226],
  [221, 238],
  [271, 217],
  [297, 214],
  [325, 188],
  [345, 165],
  [356, 168],
  [372, 184],
  [426, 182],
  [442, 198],
  [491, 166],
  [534, 174],
  [582, 172],
  [604, 127],
  [618, 80],
  [641, 48],
  [665, 31],
  [689, 24],
  [696, 50],
  [720, 52],
];
const tarn = [
  [0, 140],
  [177, 151],
  [224, 182],
  [234, 202],
  [275, 235],
  [260, 257],
  [288, 256],
  [303, 262],
  [330, 240],
  [359, 255],
  [395, 266],
  [429, 289],
  [448, 284],
  [468, 285],
  [486, 290],
  [500, 285],
  [537, 292],
  [574, 312],
  [590, 269],
  [595, 244],
  [611, 161],
  [645, 131],
  [720, 122],
];
function groundAt(x) {
  if (!pathHeights || !W) return 0;
  const v = clamp(x, 0, pathHeights.length - 1);
  return mix(pathHeights[Math.floor(v)], pathHeights[Math.ceil(v)], fract(v));
}
function canvases() {
  u = parseFloat(getComputedStyle(avatar).width) / 120 || 1;
  fxHeight = Math.round(Math.min(reader.clientHeight, H + u * 194 + 47));
  ctxTop = fxHeight - H;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  for (const c of [bg, fg]) {
    c.canvas.style.height = fxHeight + "px";
    c.canvas.width = W * dpr;
    c.canvas.height = fxHeight * dpr;
    c.setTransform(dpr, 0, 0, dpr, 0, dpr * ctxTop);
    c.lineCap = c.lineJoin = "round";
  }
}
let paintRequest = 0,
  lastStamp = "";
function ink(force = false) {
  const revision = ++paintRequest;
  const cfg = places[pick],
    pic = $("#p" + cfg.id);
  if (!pic || !pic.naturalWidth) {
    pic?.addEventListener(
      "load",
      () => {
        if (revision === paintRequest) ink(true);
      },
      { once: true }
    );
    return;
  }
  const w = vista.clientWidth,
    h = vista.clientHeight;
  if (!w || !h) return;
  const token = [w, h, nightInk(), pick, closeup, customLine || settings.writing.copy].join("|");
  if (lastStamp === token && !force) return;
  lastStamp = token;
  W = w;
  H = h;
  canvases();
  const iw = pic.naturalWidth,
    ih = pic.naturalHeight;
  let sw = iw * clamp((W / H) * 0.37, 0.47, 1),
    sh = clamp((sw * H) / W, ih * (pick === 1 ? 0.46 : 0.27), ih * 0.61);
  let sx = (iw - sw) * cfg.pivot,
    sy = Math.max(0, ih * cfg.line - sh * 0.16);
  if (pick === 3) {
    sw = iw * (W < 550 ? 0.63 : 0.94);
    sh = ih * 0.85;
    sx = (iw - sw) * 0.48;
    sy = 0;
  }
  if (pick === 4) {
    sw = iw * (W < 550 ? 0.42 : 0.65);
    sh = ih * 0.48;
    sx = (iw - sw) * 0.54;
    sy = ih * 0.31;
  }
  const skyline = new Float32Array(W);
  let poly = pick === 1 ? alpine : pick === 3 ? frost : pick === 4 ? tarn : null;
  if (poly) {
    for (let x = 0; x < W; x++) {
      const k = (sx + (sw * x) / W) / iw;
      skyline[x] = clamp(
        (H * ((interp(poly, k * (pick === 1 ? 450 : 720)) * ih) / (pick === 1 ? 300 : 480) - sy)) /
          sh,
        H * 0.045,
        H * 0.83
      );
    }
  }
  const print = mountainPrint(
    pic,
    [sx, sy, sw, sh],
    skyline,
    customLine || settings.writing.copy,
    W,
    H,
    cfg
  );
  map = { pic, sx, sy, sw, sh, W, H, print };
  ridgeFill.replaceChildren(print);
  if (kind === "code" || kind === "rest") {
    progress = flatSpot(progress);
    if (kind === "code") direction = progress > 0.5 ? -1 : 1;
  }
  const chimneyX = (W * (iw * 0.815 - sx)) / sw,
    chimneyY = (H * (ih * 0.342 - sy)) / sh;
  const air = closeup
    ? 150
    : chimneyY +
      vista.getBoundingClientRect().top -
      $(".leaf>footer", root).getBoundingClientRect().bottom;
  vapor.style.cssText =
    "left:" +
    (chimneyX - 102) +
    "px;top:" +
    (chimneyY - 101) +
    "px;transform-origin:102px 101px;transform:scale(" +
    clamp(air / 91, 0.35, 0.92) +
    ")";
  vapor.hidden = pick !== 0 || isPaused;
  sourceWords = (customLine || settings.writing.copy).trim().replace(/\s+/g, " ");
  if (!sourceWords) sourceWords = lettering;
  if (rig) drawFrame(0);
}
let lastVapor = -50;
function smoke() {
  if (pick !== 0 || isPaused || time - lastVapor < 0.065) return;
  lastVapor = time;
  vap.clearRect(0, 0, 300, 210);
  vap.font = "500 17px GMono, monospace";
  vap.fillStyle = nightInk() ? "#9ae6ab" : "#0a6530";
  for (let i = 0; i < 16; i++) {
    const n = time * 3.1 - i,
      t = (i + fract(n)) / 16,
      x = 201 - (86 + wind * 39) * t ** 1.5 + Math.sin(t * 8 - time * 1.25) * 19 * t;
    vap.save();
    vap.translate(x, 201 - t * 171);
    vap.rotate(-0.16 - 0.48 * t + 0.19 * Math.sin(time + t * 11));
    vap.globalAlpha = 0.83 * (1 - t);
    vap.fillText(sourceWords[(Math.floor(n) + sourceWords.length * 20) % sourceWords.length], 0, 0);
    vap.restore();
  }
}
function flatSpot(x) {
  if (!pathHeights || !W || !map) return x;
  const span = (kind === "code" ? 43 : 54) * u;
  const boundary = kind === "code" ? (x > 0.53 ? 0.94 : 0.43) : 0.86;
  const last = Math.min(W - span - 6, W * boundary);
  let best = Infinity,
    at = x;
  for (
    let i = Math.max(span + 15, W * (kind === "code" && x > 0.53 ? 0.61 : 0.12));
    i <= last;
    i += 2
  ) {
    let low = Infinity,
      hi = -Infinity,
      cost = 0;
    for (let px = i - span; px <= i + span; px += Math.max(1, span / 20)) {
      const h = rim[clamp(Math.round(px), 0, rim.length - 1)];
      low = Math.min(low, h);
      hi = Math.max(hi, h);
      cost += Math.abs(groundAt(i) - h);
    }
    cost =
      0.85 * (hi - low) +
      0.025 * cost +
      0.092 * Math.abs(i - W * x) +
      0.075 * Math.max(0, H * 0.35 - groundAt(i));
    if (cost < best) {
      at = i / W;
      best = cost;
    }
  }
  return at;
}
