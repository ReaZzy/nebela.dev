// Positive wind comes from the right. All the poses use the local coordinate
// system of the figure, so the same slip works along either side of the ridge.
let storm,
  showerLimit = -10000,
  pops = [],
  lastContact = [];
// A pending cue has no age yet. Keep trigonometry and SVG coordinates finite.
const since = (cue) => (Number.isFinite(cue) ? time - cue : -10);
function resetWind() {
  storm = {
    busy: false,
    held: false,
    start: -100,
    hit: Infinity,
    rise: Infinity,
    side: 1,
    offset: 0,
    brace: 0,
    fall: 0,
    stand: 0,
    slide: 0,
    impact: false,
    planted: false,
    swiped: false,
  };
  pops = [];
  lastContact = [];
  wind = 0;
}
function clearAir() {
  const text = closeup ? invitation : $(".pull", root);
  showerLimit = text?.offsetHeight
    ? text.getBoundingClientRect().bottom - vista.getBoundingClientRect().top + 6
    : -10000;
  // A hold in the shower should work even just above the character's head.
  vista.style.setProperty("--gust-reach", Math.max(0, Math.min(ctxTop, -showerLimit)) + "px");
}
function startWind(fraction) {
  if (storm.busy && Number.isFinite(storm.hit)) return;
  const side = Math.abs(fraction - progress) < 0.065 ? direction : Math.sign(fraction - progress);
  resetWind();
  Object.assign(storm, {
    busy: true,
    held: true,
    start: time,
    origin: fraction,
    side,
    offset: 0,
    route: Math.sign(goal - progress) || direction,
  });
  face(side);
  switchSound("gust");
  if (frozen()) {
    storm.hit = time - 0.69;
    storm.start = time - 1.23;
    storm.impact = true;
    drawFrame(0);
  }
}
function swipeWind(fraction) {
  if (!storm.held || storm.swiped || Number.isFinite(storm.hit)) return;
  const shift = (fraction - storm.origin) * W;
  if (Math.abs(shift) < Math.min(W * 0.1, 48)) return;
  storm.side = -Math.sign(shift);
  face(storm.side);
  storm.swiped = true;
  storm.hit = time + 0.17;
}
function blowAcross(sign) {
  if (frozen() && storm.busy) {
    resetWind();
    drawFrame(0);
    return;
  }
  if (storm.busy && Number.isFinite(storm.hit)) return;
  startWind(progress - sign * 0.12);
  if (!frozen()) {
    storm.swiped = true;
    storm.hit = time + 0.29;
    storm.held = false;
  }
}
function releaseWind(cancel = false) {
  if (!storm.busy) return;
  if (frozen()) {
    resetWind();
    drawFrame(0);
    return;
  }
  if (!cancel) swipeWind(focusX);
  storm.held = false;
  if (cancel && time < storm.hit) storm.hit = Infinity;
  if (!cancel && time - storm.start >= 0.47 && !Number.isFinite(storm.hit))
    storm.hit = storm.start + 0.47;
}

// The hip moves downhill a little farther on impact. The boots and the
// supporting hand sample the actual terrain independently.
function weather(delta) {
  const s = storm;
  if (!s.busy) {
    const n = interest ? clamp((focusX - progress) * 1.6, -1, 1) * 0.39 : 0;
    wind = spring(wind, 0.21 * direction + n + wave(time, 0.18) * 0.14, 3.8, delta);
    return;
  }
  const age = time - s.start;
  if (s.held && age >= 0.47 && !Number.isFinite(s.hit)) s.hit = s.start + 0.47;
  if (Number.isFinite(s.hit) && !s.held && s.rise === Infinity)
    s.rise = Math.max(s.hit + 1.06, time);
  const t = since(s.hit),
    up = since(s.rise);
  const strong = Number.isFinite(s.hit);
  const pressure = strong ? 1 - phase(t, 0.28, 1.05) : s.held ? 1 : 1 - phase(age, 0.17, 0.59);
  s.brace = phase(age, 0, 0.24) * pressure;
  const target = s.side * clamp(0.19 + 0.8 * s.brace + 0.07 * wave(age, 2.1), 0, 1.09);
  wind = frozen() ? target : spring(wind, target, 11, delta);
  drive = spring(drive, 0, 14, delta);
  const fall = clamp((t - 0.05) / 0.395);
  s.stand = phase(up, 0.032, 0.697);
  s.fall = fall * fall * (1 - s.stand);
  s.slide = phase(t, 0.018, 0.449) * (1 - s.stand);
  const travel =
    s.brace * 3.4 +
    phase(t, 0.07, 0.45) * 17 +
    phase(t, 0.45, 0.67) * 4 -
    phase(up, 0.17, 0.73) * 7;
  if (!frozen()) {
    progress = clamp(progress - ((travel - s.offset) * s.side * u) / W, edge(), 1 - edge());
    s.offset = travel;
  }
  if (t >= 0.438 && !s.impact) {
    s.impact = true;
    splash(progress * W, 2.6);
    switchSound("splash");
  }
  if (up > 0.065 && !s.planted) {
    s.planted = true;
    switchSound("raise");
  }
  if ((!strong && !s.held && age > 0.65) || up > 1.17) {
    s.busy = false;
    s.fall = s.slide = s.brace = 0;
    face(Math.sign(goal - progress) || s.route);
    if (restUntil !== Infinity) restUntil = time + 0.26;
  }
}
function splash(x, size = 1) {
  pops.push({ at: time, x, y: groundAt(x), size });
}
const xy = (x, y) => round(x) + " " + round(y);
function sleeve(nodes, sx, sy, ex, ey, wx, wy) {
  const l = Math.max(1, Math.hypot(wx - ex, wy - ey));
  const dx = (wx - ex) / l,
    dy = (wy - ey) / l;
  const line = "M" + xy(sx, sy) + "L" + xy(ex, ey) + "L" + xy(wx - dx * 2.7, wy - dy * 2.7);
  for (let i = 0; i < 2; i++) setSVG(nodes[i], "d", line);
  const cx = wx - 2.8 * dx,
    cy = wy - 2.8 * dy;
  setSVG(
    nodes[2],
    "d",
    "M" + xy(cx - 3.5 * dy, cy + 3.5 * dx) + "L" + xy(cx + 3.5 * dy, cy - 3.5 * dx)
  );
  setSVG(nodes[3], "d", "M" + xy(wx + 0.1 * dx, wy + 0.1 * dy) + "l" + xy(dx * 2.1, dy * 2.1));
  if (nodes[4])
    setSVG(
      nodes[4],
      "d",
      "M" +
        xy(mix(sx, ex, 0.15) - 2, mix(sy, ey, 0.15)) +
        "L" +
        xy(mix(sx, ex, 0.66) - 2, mix(sy, ey, 0.66))
    );
}
function walkInRain(x, now) {
  const s = storm,
    t = since(s.hit),
    up = since(s.rise);
  const d = drive,
    f = s.fall,
    slide = s.slide,
    bracing = s.brace;
  const leaning = clamp(Math.abs(wind));
  const bob = wave(now, 0.46),
    stride = Math.cos(fullTurn * footCycle) * d;
  const hx = 59,
    hy = 71;
  const localGround = (lx) => 103 + (groundAt(x + (lx - 60) * u * direction) - groundY) / u;
  const angleAt = (lx) =>
    (Math.atan2(localGround(lx + 5) - localGround(lx - 5), 10) * 180) / Math.PI;
  const seat = beat(t, 0.12, 0.46, 0.54, 0.99) * (1 - s.stand);
  const thump = beat(t, 0.39, 0.455, 0.456, 0.6);
  const bounce = beat(t, 0.451, 0.56, 0.58, 0.77);
  const snatch = beat(t, -0.06, 0.092, 0.103, 0.38);
  const push = beat(up, -0.02, 0.296, 0.448, 0.85);
  const shake = beat(up, 0.68, 0.78, 0.89, 1.14) * wave(up, 4.35);
  const easeDown = phase(t, 0.46, 0.98);
  const sitTilt = clamp(
    (Math.atan2(localGround(60) - localGround(24), 36) * 180) / Math.PI,
    -20,
    22
  );
  const legs = [0, 1].map((i) => footPlan(i, x, hx, false, d, footCycle, 0));
  const heightAtRest = hy - 1.35 + 0.6 * bob + 0.65 * leaning + 2.7 * bracing + 1.4 * snatch;
  let height = mix(heightAtRest, 68.7 - 1.7 * Math.cos(footCycle * fullTurn * 2), d);
  for (const foot of legs)
    if (foot.ground || d < 0.33) height = Math.max(height, foot.py - foot.tip);
  const seated = localGround(59) - 11.1 - 2.8 * bounce + thump;
  height = mix(height, seated, f) + 2.4 * push;
  let tilt = 3.4 + leaning * 7.8 + bracing * 13 + 2 * stride + 0.92 * bob;
  tilt = mix(
    tilt,
    -62 + sitTilt * 0.84 + easeDown * 32,
    phase(t, 0.027, 0.41) * (1 - phase(up, 0, 0.43))
  );
  tilt += 6.2 * snatch + 5.5 * bounce + push * 23 + 2 * shake;
  // A loose shell folds under his hip instead of piercing the ground.
  const fold = phase(t, 0.155, 0.391) * (1 - phase(up, 0.015, 0.447));
  const billow = bracing * (0.86 + 0.14 * wave(now, 4));
  const flap = wave(now, 2.64) * leaning;
  const hemX = mix(36 - billow * 9 - flap * 1.6, 44, fold);
  const hemY = mix(75 - billow * 7 + flap * 1.5, 70, fold);
  const backX = mix(38 - billow * 4, 42, fold),
    backY = mix(63, 57, fold);
  const a = (-tilt * Math.PI) / 180;
  if (slide > 0) {
    for (const [px, py] of [
      [hemX, hemY],
      [backX, backY],
      [53, 76],
      [74, 75],
    ]) {
      const dx = px - hx,
        dy = py - hy;
      const x0 = hx + dx * Math.cos(a) + dy * Math.sin(a);
      const below = dy * Math.cos(a) - dx * Math.sin(a);
      height = Math.min(height, localGround(x0) - below - 0.85);
    }
  }
  tr(rig.body, shift(0, height - hy) + " " + rot(tilt, hx, hy));
  // Kick the leading foot out first, then tuck the heels under the knees to stand.
  for (const [i, foot] of legs.entries()) {
    const k = i ? phase(t, -0.055, 0.292) : phase(t, 0.128, 0.449);
    const stretch = k * (1 - phase(up, 0.015, 0.52));
    const reach = (i ? 34 : 24) + (i ? 2 : -5) * seat;
    const lx = mix(foot.px, hx + reach, stretch) - (i ? 0 : 4) * bracing * (1 - slide);
    const rising = beat(up, 0, 0.31, 0.36, 0.63);
    const kick = beat(t, i ? -0.03 : 0.16, i ? 0.347 : 0.489, i ? 0.415 : 0.528, i ? 0.73 : 0.81);
    foot.px = lx;
    foot.dx = lx - hx;
    const air = kick * (i ? 16 : 9) + rising * (i ? 3.5 : 5.4);
    foot.py = mix(foot.py, localGround(lx) - 3, Math.max(stretch, rising)) - air;
    foot.toe = mix(foot.toe, clamp(angleAt(lx), -28, 28) - (i ? 39 : 28) - kick * 29, stretch);
    legPose(foot, hx, height, false);
    if (!lastContact[i] && foot.ground && d > 0.38) splash(foot.absX);
    lastContact[i] = foot.ground;
  }
  const tug = beat(up, 0.51, 0.76, 0.93, 1.13);
  tr(
    rig.head,
    rot(2.4 + lookY * 3 + bracing * 5 - tilt * 0.22 + f * 7 + shake * 6 + tug * 3, 64, 42)
  );
  setSVG(
    rig.shell,
    "d",
    "M49 38Q41 38 38 46L" +
      xy(backX, backY) +
      "L" +
      xy(hemX, hemY) +
      "Q52 80 74 75L76 49Q77 40 66 38Z"
  );
  setSVG(
    rig.hemShade,
    "d",
    "M" +
      xy(hemX + 2, hemY - 3) +
      "Q55 74 67 70L73 65L73 74Q54 79 " +
      xy(hemX + 1.5, hemY - 0.9) +
      "Z"
  );
  const cordX = 46 - (5 + wind * direction * 13) - flap * 2;
  const cordY = 54 - 11 * leaning + flap * 2;
  setSVG(
    rig.drawcord,
    "d",
    "M47 41Q" + xy(41 - 6 * leaning, 48 - 6 * leaning) + " " + xy(cordX, cordY)
  );
  setSVG(rig.toggle, "cx", cordX);
  setSVG(rig.toggle, "cy", cordY);
  tr(rig.zipPull, rot(-7 + flap * 11 + leaning * 34 - tilt * 0.44, 69, 47));
  const drip = fract(now * 0.8);
  tr(rig.drop, shift(-drip * 2, drip * 3));
  setAlpha(rig.drop, beat(drip, 0, 0.15, 0.68, 1));
  const stumble = beat(t, 0.032, 0.235, 0.414, 0.838);
  const grip = clamp(Math.max(bracing * (1 - slide), tug));
  const handDown = phase(t, 0.17, 0.421) * (1 - phase(up, 0.15, 0.57));
  // Plant the near hand on the ground behind the hip, independent of body rotation.
  const wrist = 33 - 5 * seat - 3 * push;
  const localX = wrist - hx,
    localY = localGround(wrist) - 3.4 - height;
  const plantX = hx + localX * Math.cos(a) - localY * Math.sin(a);
  const plantY = hy + localX * Math.sin(a) + localY * Math.cos(a);
  let wx = mix(47 - 12 * stride, 56, grip),
    wy = mix(71 - Math.abs(stride) * 2, 35, grip);
  wx = mix(wx, plantX, handDown);
  wy = mix(wy, plantY, handDown);
  const ex = mix(37 - 9 * stride, 37, grip),
    ey = mix(60, 47, grip);
  sleeve(
    rig.arms[1],
    45,
    47,
    mix(ex, (wx + 45) * 0.5 - 3, handDown),
    mix(ey, (wy + 47) * 0.5 + 3, handDown),
    wx,
    wy
  );
  const elbowX = 78 + stride * 9 + stumble * 7 + 6 * push;
  const elbowY = 58 - stumble * 13 + 5 * f;
  const handX = 77 + stride * 14 + stumble * 21 + f * 9 + 10 * push;
  const handY = 71 - 26 * stumble - 12 * bracing - 3 * f - 8 * push;
  sleeve(rig.arms[0], 70, 46, elbowX, elbowY, handX, handY);
}
function wetWeather(x) {
  const spread = Math.min(0.68 * W, 219 * u),
    tilt = 0.075 + 1.37 * wind;
  for (let k = 0; k < 69; k++) {
    const depth = rand(k + 5.25),
      p = fract(rand(k + 12.8) + time * (1.15 + 1.6 * depth));
    const end = x + (rand(k + 0.9) - 0.5) * spread * 2;
    const bottom = groundAt(end),
      length = (5 + depth * 7 + 7 * storm.brace) * u;
    const py = bottom - (1 - p) * (158 + 40 * depth) * u;
    const px = end + tilt * (bottom - py);
    const strength = 1 - clamp(Math.abs(px - x) / spread);
    const c = k % 7 === 1 ? fg : bg;
    if (py - length < showerLimit) continue;
    c.globalAlpha =
      clamp(0.24 + depth * 0.75) *
      beat(p, 0, 0.24, 0.89, 1) *
      strength *
      phase(py - length, showerLimit, showerLimit + Math.max(14, 17 * u));
    c.strokeStyle = nightInk() ? "#aed9fc" : "#326598";
    c.lineWidth = (1 + depth * 0.62) * Math.max(0.75, u);
    c.beginPath();
    c.moveTo(px + length * tilt, py - length);
    c.lineTo(px, py);
    c.stroke();
    if (p > 0.965 && strength > 0.25) {
      c.globalAlpha *= 0.58;
      c.beginPath();
      c.ellipse(end, bottom, Math.max(1, 6 * u), Math.max(0.65, u * 1.2), 0, 0, fullTurn);
      c.stroke();
    }
  }
  pops = pops.filter(({ at, x, y, size }) => {
    const k = (time - at) / (0.32 + 0.042 * size);
    if (k >= 1) return false;
    fg.strokeStyle = nightInk() ? "#a1ccec" : "#28669d";
    fg.globalAlpha = (1 - k) * 0.9;
    fg.lineWidth = Math.max(0.85, 1.45 * u);
    const count = size > 1 ? 12 : 4;
    for (let i = 0; i < count; i++) {
      const dx = (i % 2 === 0 ? -1 : 1) * (9 + rand(i + 9) * 12) * size * u;
      const dy = (5 + rand(i + 17) * 6) * size * u;
      const l = x + dx * k,
        m = mix(y, groundAt(x + dx), k) - 4 * dy * k * (1 - k);
      fg.beginPath();
      fg.moveTo(l, m);
      fg.lineTo(l + dx * 0.06, m - dy * 0.18 * (1 - 2 * k));
      fg.stroke();
    }
    fg.beginPath();
    fg.ellipse(x, y + u, Math.max(0.5, 11 * k * size * u), u * 2 * k, 0, 0, fullTurn);
    fg.stroke();
    return true;
  });
}
