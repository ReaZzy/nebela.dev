function prepare() {
  flip.innerHTML = cast[kind];
  const get = (sel) => $(sel, flip);
  const part = {
    body: get(".body"),
    head: get(".nod"),
    eye: get(".blink"),
    swing: get(".sway"),
    bag: get(".pack"),
    tug: get(".tug"),
    top: get(".lid"),
    keys: [get(".typeleft"), get(".typeright")],
    caret: get(".caret"),
  };
  part.limbs = [get(".back"), get(".front")].filter(Boolean).map((g) => ({
    shin: g.firstElementChild,
    shoe: g.lastElementChild,
    sock: kind === "run" ? g.children[1] : null,
  }));
  part.chest = [...part.body.children];

  part.hair = get(".hairTail");
  if (kind === "photo") {
    part.camera = [...get(".scope").children];
    part.finger = get(".finger");
    part.glint = get(".glint");
    part.strap = get(".strap");
  }
  if (kind === "rest") {
    for (const name of ["bentLeg", "otherShoe", "crease", "heel", "reach", "shut"])
      part[name] = get("." + name);
    part.hand = [...part.reach.children];
    part.ankle = get(".heel-leg");
  }

  if (kind === "run") {
    const watch = document.createElementNS("http://www.w3.org/2000/svg", "circle");
    for (const [k, v] of Object.entries({
      r: 2.9,
      fill: "#14241a",
      stroke: "#9ce7a2",
      "stroke-width": 1.4,
    }))
      watch.setAttribute(k, v);
    part.body.append(watch);
    part.watch = watch;
  }
  if (kind === "rain") {
    for (const name of ["shell", "hemShade", "drawcord", "toggle", "zipPull", "drop"])
      part[name] = get("." + name);
    part.arms = [get(".farSleeve"), get(".nearSleeve")].map((g) => [...g.children]);
  }
  rig = part;
}
function swingEye(blinkOffset = 0) {
  if (!rig.eye) return;
  const p = fract((time + blinkOffset) / 4.3);
  tr(
    rig.eye,
    shift(lookX * 0.8, 1 + lookY * 0.68) +
      " scale(1 " +
      (1 - 0.94 * beat(p, 0.932, 0.945, 0.955, 0.974)) +
      ") translate(0 -1)"
  );
}
function footPlan(index, x, hipX, run, driveNow, step, push) {
  const ph = fract(step + 0.5 * index),
    leg = rig.limbs[index];
  const contact = run ? 0.296 : 0.515,
    length = run ? 116 : 63;
  const t = clamp((ph - contact) / (1 - contact));
  const rise = Math.sin(t * Math.PI);
  const ground = ph < contact;
  let dx = ground ? (contact / 2 - ph) * length : contact * length * (smooth(t) - 0.5);
  if (run) dx += rise * (-14 + 19 * phase(t, 0.38, 0.76));
  const reach = kind === "photo" ? 13 + push * 4 : kind === "rain" ? 14 : kind === "run" ? 10 : 11;
  dx = mix(index ? reach : -reach, dx, driveNow);
  if (run && hopHeight > 0) dx = mix(dx, index ? 21 : -24, hopHeight);
  const px = hipX + dx,
    absX = x + (px - 60) * u * direction;
  const lip = (groundAt(absX) - groundY) / u;
  const angle =
    (Math.atan2(groundAt(absX + u * 5 * direction) - groundAt(absX - u * 5 * direction), 10 * u) *
      180) /
    Math.PI;
  const up = rise * (run ? 20 + 5 * (1 - t) : 7.8) * driveNow;
  const toe = clamp(angle, -24, 24) + rise * (run ? 71 : 32) * (1.55 - t) * driveNow;
  let py = 100 + lip - up;
  if (run && hopHeight > 0)
    py = mix(py, index ? 85 - 6 * hopHeight : 84 + 3 * hopHeight, hopHeight);
  return {
    leg,
    px,
    py,
    dx,
    toe: run ? mix(toe, index ? -20 : 63, hopHeight) : toe,
    ground: ground && hopHeight < 0.1,
    ph,
    absX,
    tip: Math.max(1, Math.sqrt(Math.max(4, (run ? 38.6 : 34.1) ** 2 - dx ** 2))),
  };
}
function legPose(foot, hx, hy, run) {
  const { leg, px, py, dx, toe } = foot;
  const dy = py - hy,
    len = Math.hypot(dx, dy) || 1;
  const bend = Math.sqrt(Math.max(1, (run ? 19.1 : 17.05) ** 2 - (len * len) / 4));
  const kx = (px + hx) * 0.5 + (bend * dy) / len,
    ky = (py + hy) * 0.5 - (bend * dx) / len;
  setSVG(
    leg.shin,
    "d",
    "M" +
      hx +
      " " +
      round(hy) +
      "L" +
      round(kx) +
      " " +
      round(ky) +
      "L" +
      round(px) +
      " " +
      round(py)
  );
  if (leg.sock)
    setSVG(
      leg.sock,
      "d",
      "M" +
        round(mix(px, kx, 0.42)) +
        " " +
        round(mix(py, ky, 0.42)) +
        "L" +
        round(px) +
        " " +
        round(py)
    );
  tr(leg.shoe, shift(px, py) + " rotate(" + round(toe) + ") scale(" + (run ? 1.12 : 0.94) + ")");
}
function onFeet(x, now) {
  if (kind === "rain") {
    walkInRain(x, now);
    return;
  }
  const run = kind === "run",
    photo = kind === "photo";
  const hx = run ? 54 : photo ? 55 : 59,
    hy = run ? 66 : photo ? 70 : 71;
  const d = drive,
    swing = Math.cos(fullTurn * footCycle) * d,
    step = Math.sin(footCycle * fullTurn * 2);
  const grade = clamp(
    (groundAt(x + direction * 14 * u) - groundAt(x - direction * 14 * u)) / (28 * u),
    -0.49,
    0.49
  );
  const air = run ? Math.max(0, -Math.cos((footCycle - 0.15) * 2 * fullTurn)) : 0;
  const stomp = run
    ? 1.2 * Math.cos((footCycle - 0.15) * 2 * fullTurn)
    : -1.9 * Math.cos((footCycle - 0.25) * 2 * fullTurn);
  const launch = run ? beat(now - jumpAt, 0, 0.052, 0.065, 0.14) : 0;
  const impact = run ? beat(now - landed, 0, 0.06, 0.085, 0.29) : 0;
  const unwind = run ? beat(now - arrive, 0, 0.4, 1.14, 1.82) * (1 - hopHeight) : 0;
  const breath = wave(now, run ? 0.59 : 0.31);
  const legs = [0, 1].map((i) => footPlan(i, x, hx, run, d, footCycle, lift));
  let height = mix(
    hy + (run ? -0.8 : -1.85) + breath * 0.53,
    (run ? 65.6 : 68.7) + stomp - air * 4,
    d
  );
  for (const foot of legs)
    if (foot.ground || d < 0.33) height = Math.max(height, foot.py - foot.tip);
  const duck = lift * 4.6 + unwind * 4 + launch * 6 + impact * 5;
  height += duck;
  const inclination = run ? mix(-14, 2, d) + unwind * 22 : photo ? lift * 4 : 3 * d;
  const posture =
    inclination -
    grade * 12 * d +
    0.9 * breath +
    (run ? speedUp * 7 + launch * 10 + impact * 9 - 6 * hopHeight : 0) +
    (photo ? 1.8 * beat(now - shutter, 0, 0.05, 0.07, 0.22) : 0);
  if (rig.hair)
    tr(
      rig.hair,
      rot(4 * d * wave(now, run ? 3.5 : 2) + 12 * speedUp + 15 * hopHeight - 10 * impact, -10, 0)
    );
  tr(rig.body, shift(0, height - hy) + " " + rot(posture, hx, hy));
  for (const foot of legs) legPose(foot, hx, height, run);
  swingEye();
  const gaze = lookY * 8 + lookX * direction * 2;
  const b = rig.chest;
  if (kind === "travel") {
    const t = now - arrive,
      pull = Math.max(
        beat(t, 0.12, 0.43, 0.48, 0.83),
        beat(now - startTime, 0.2, 0.48, 0.58, 0.91)
      );
    const scan = beat(t, 0.65, 1.36, 2.1, 2.6);
    const scout = Math.max(scan * 0.97, peekLevel);
    tr(rig.head, rot(gaze * 0.8 - 11 * scout + pull * 6 - 1.6 * step * d - posture * 0.4, 60, 41));
    tr(
      rig.bag,
      shift(-0.8 * d * step, -2.5 * pull + d * step * 1.25) +
        " " +
        rot(swing * 3.1 - pull * 6, 47, 40)
    );
    tr(rig.tug, shift(1.7 * pull, -1.7 * pull) + " " + rot(-14 * pull - 2.7 * swing, 46, 49));
    const a = ((-26 * swing + 4 * breath) * Math.PI) / 180;
    const steer = (focusY - 0.2) * 2;
    const ex =
      mix(69 + Math.cos(a) * 9 - Math.sin(a) * 14, 88, scout) + 4 * Math.sin(scout * Math.PI);
    const ey = mix(46 + Math.sin(a) * 9 + Math.cos(a) * 14, 43 + steer, scout);
    const wx =
      mix(69 + Math.cos(a) * 6 - Math.sin(a) * 25, 79, scout) + 7 * Math.sin(scout * Math.PI);
    const wy = mix(46 + Math.sin(a) * 6 + Math.cos(a) * 25, 23 + steer, scout);
    setSVG(b[0], "d", "M69 46L" + round(ex) + " " + round(ey) + "L" + round(wx) + " " + round(wy));
    setSVG(
      b[1],
      "d",
      "M" + round(wx) + " " + round(wy) + "l" + round(-0.5 + 7 * scout) + " " + round(3 - 4 * scout)
    );
    if (scout > 0.3 && rig.body.lastElementChild !== b[1]) {
      rig.body.append(b[0], b[1]);
    } else if (scout <= 0.3 && rig.body.firstElementChild !== b[0]) {
      rig.body.prepend(b[0], b[1]);
    }
  } else if (photo) photograph(now);
  else if (run) runner(now, unwind, posture);
}
function photograph(now) {
  const c = rig.camera,
    b = rig.chest,
    age = now - shutter;
  const reading = Math.max(
    beat(age, 0.24, 0.68, 1.57, 2.11),
    cam.viewing && cameraOpen() ? cam.position : 0
  );
  const kick = beat(age, 0, 0.038, 0.057, 0.167);
  const a = lift;
  const hand = cam.holding ? 0.86 : kick;
  const breath = wave(now, 0.41);
  const cx = mix(76 + reading * 4, 80.8, a) - 1.4 * kick + Math.sin(a * Math.PI) * 4;
  const cy = mix(58 + breath * 0.8 - reading * 6.2, 31.8, a) - 0.85 * kick;
  const angle = mix(11 + reading * 13, frameAim, a) - kick * 3;
  const rad = (angle * Math.PI) / 180;
  const rotatePoint = (x, y) => [
    cx + x * Math.cos(rad) - y * Math.sin(rad),
    cy + x * Math.sin(rad) + y * Math.cos(rad),
  ];
  const [wrx, wry] = rotatePoint(-9, 0.7),
    [tx, ty] = rotatePoint(9, 6.45),
    [ax, ay] = rotatePoint(-6, 4);
  const ex = 48 + 9 * a + 2.6 * reading,
    ey = 67 - 13 * a - 1.5 * reading;
  setSVG(c[0], "d", "M41 56L" + round(ex) + " " + round(ey) + "L" + round(wrx) + " " + round(wry));
  tr(c[1], shift(cx, cy) + " rotate(" + round(angle) + ")");
  setSVG(b[0], "d", "M66 49Q77 " + round(74 - 18 * a) + " " + round(tx) + " " + round(ty));
  const wx = mix(ex, wrx, 0.49),
    wy = mix(ey, wry, 0.49);
  for (let i of [2, 3]) setSVG(c[i], "d", "M" + round(wx - 1.2) + " " + round(wy - 2) + "l3 4");
  setSVG(
    c[4],
    "d",
    "M" + round(wrx - 2.7) + " " + round(wry + 1.6) + "L" + round(wrx) + " " + round(wry)
  );
  setSVG(c[5], "d", "M" + round(tx - 6) + " " + round(ty - 1) + "q5 3 8 .1");
  const slack = 6 * wave(now, 1.75) * Math.sin(a * Math.PI);
  setSVG(
    rig.strap,
    "d",
    "M47 43Q" +
      round(58 + slack) +
      " " +
      round(84 - a * 17 + slack) +
      " " +
      round(ax) +
      " " +
      round(ay) +
      "M66 45Q69 " +
      round(58 - a * 10) +
      " " +
      round(ax) +
      " " +
      round(ay)
  );
  tr(rig.finger, shift(0.4 * hand, hand * 0.98));
  tr(rig.glint, shift(0.38 * reading, -0.72 * a));
  tr(
    rig.head,
    rot(-17 * a + 0.39 * frameAim * a + 13 * reading + 1.36 * breath + kick * 1.7, 58, 42)
  );
}
function runner(now, unwind, posture) {
  const b = rig.chest,
    checking =
      Math.max(
        beat(now - startTime, 0.03, 0.35, 0.64, 0.96),
        beat(now - arrive, 0.8, 1.25, 1.88, 2.38)
      ) *
      (1 - hopHeight) *
      (1 - drive * 0.82);
  const pump = (sx, sy, offset, near) => {
    const phaseShift = Math.cos((footCycle - 0.04) * fullTurn) * offset;
    const shoulder = ((-11 + phaseShift * 71) * Math.PI) / 180;
    const angle = ((81 + phaseShift * 69) * Math.PI) / 180;
    let ex = mix(sx - 3, sx + 18.6 * Math.sin(shoulder), drive),
      ey = mix(sy + 15, sy + 18.6 * Math.cos(shoulder), drive);
    let wx = mix(sx - 3, sx + 18.6 * Math.sin(shoulder) + 16.9 * Math.sin(angle), drive);
    let wy = mix(sy + 30, sy + 18.6 * Math.cos(shoulder) + 16.9 * Math.cos(angle), drive);
    if (hopHeight > 0) {
      ex = mix(ex, near ? 70 : 54, hopHeight);
      ey = mix(ey, near ? 53 : 33, hopHeight);
      wx = mix(wx, near ? 85 : 44, hopHeight);
      wy = mix(wy, near ? 34 : 49, hopHeight);
    }
    if (near) {
      ex = mix(ex, 51, checking);
      ey = mix(ey, 60, checking);
      wx = mix(wx, 72, checking);
      wy = mix(wy, 51, checking);
    }
    ex -= unwind * 3;
    wx -= unwind * 2;
    wy += unwind * 2;
    if (unwind > 0.01) {
      ex = mix(ex, near ? 58 : 71, unwind);
      ey = mix(ey, 59, unwind);
      wx = mix(wx, near ? 70 : 79, unwind);
      wy = mix(wy, near ? 69 : 67, unwind);
    }
    return {
      d:
        "M" + sx + " " + sy + "L" + round(ex) + " " + round(ey) + "L" + round(wx) + " " + round(wy),
      tip: "M" + round(wx) + " " + round(wy) + "l1 -1",
      ex,
      ey,
      wx,
      wy,
    };
  };
  const a = pump(56, 44, 1, true),
    other = pump(69, 43, -1, false);
  setSVG(b[0], "d", other.d);
  setSVG(b[1], "d", other.tip);
  setSVG(b[6], "d", a.d);
  setSVG(b[8], "d", a.tip);
  const wx = mix(a.ex, a.wx, 0.7),
    wy = mix(a.ey, a.wy, 0.7),
    mag = Math.hypot(a.wx - a.ex, a.wy - a.ey) || 1;
  const cx = (2.6 * (a.ey - a.wy)) / mag,
    cy = (2.6 * (a.wx - a.ex)) / mag;
  setSVG(
    b[7],
    "d",
    "M" + round(wx - cx) + " " + round(wy - cy) + "l" + round(cx * 2) + " " + round(cy * 2)
  );
  setSVG(rig.watch, "cx", wx);
  setSVG(rig.watch, "cy", wy);
  tr(
    rig.head,
    rot(checking * 29 - 6 * drive + 1.6 * wave(now, 0.83) - posture * 0.63 + unwind * 10, 70, 38)
  );
}
