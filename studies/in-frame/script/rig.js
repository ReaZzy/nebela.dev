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
  };
  part.limbs = [get(".back"), get(".front")].filter(Boolean).map((g) => ({
    shin: g.firstElementChild,
    shoe: g.lastElementChild,
    sock: kind === "run" ? g.children[1] : null,
  }));
  part.chest = [...part.body.children];

  part.hair = get(".hairTail");
  if (kind === "photo") Object.assign(part, cameraParts(flip));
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
  rig = part;
}
// Secondary movement follows the pose, independent of display refresh rate.
// Reset on the first frame after a cut, resize, or change of character.
function followPose(part, key, target, rate, delta = dt) {
  const next = delta && part[key] != null ? spring(part[key], target, rate, delta) : target;
  part[key] = next;
  return next;
}
function swingEye(blinkOffset = 0) {
  if (!rig.eye) return;
  const p = fract((time + blinkOffset) / 4.3);
  tr(
    rig.eye,
    shift(lookX * 0.8, 1 + lookY * 0.68) +
      " scale(1 " +
      round(1 - 0.94 * beat(p, 0.932, 0.945, 0.955, 0.974)) +
      ") translate(0 -1)"
  );
}
function footPlan(index, x, hipX, run, driveNow, step, push) {
  const ph = fract(step + 0.5 * index),
    leg = rig.limbs[index];
  const contact = run ? 0.296 : 0.515,
    length = legLength(run);
  const t = clamp((ph - contact) / (1 - contact));
  const rise = Math.sin(t * Math.PI);
  const ground = ph < contact;
  let dx = ground ? (contact / 2 - ph) * length : contact * length * (smooth(t) - 0.5);
  if (run) dx += rise * (-14 + 19 * phase(t, 0.38, 0.76));
  const reach = kind === "photo" ? 13 + push * 4 : kind === "run" ? 10 : 11;
  dx = mix(index ? reach : -reach, dx, driveNow);
  if (run && hopHeight > 0) dx = mix(dx, index ? 21 : -24, hopHeight);
  dx = mix(dx, index ? 16 : -10, trek.slide);
  dx = mix(dx, index ? 17 : 3, trek.sail);
  const px = hipX + dx,
    absX = x + (px - 60) * u * direction;
  const lip = handoff ? 0 : clamp((trailY(absX) - groundY) / u, -16, 16);
  const angle =
    (Math.atan2(trailY(absX + u * 5 * direction) - trailY(absX - u * 5 * direction), 10 * u) *
      180) /
    Math.PI;
  const up = rise * (run ? 20 + 5 * (1 - t) : 7.8 + 5 * trek.climb) * driveNow * (1 - trek.slide);
  // Roll off the toe, then bring the heel forward to find the next step.
  const roll =
    (beat(ph, contact * 0.68, contact, contact + 0.015, contact + 0.16) * (run ? 17 : 10) -
      8 * beat(ph, 0.82, 0.955, 0.963, 1)) *
    driveNow *
    (1 - trek.slide);
  const toe =
    followPose(leg, "sole", clamp(angle, -24 - 17 * trek.climb, 24 + 14 * trek.slide), 32) +
    roll +
    rise * (run ? 71 : 32) * (1.55 - t) * driveNow * (1 - trek.slide);
  let py = 100 + lip - up;
  if (run && hopHeight > 0)
    py = mix(py, index ? 85 - 6 * hopHeight : 84 + 3 * hopHeight, hopHeight);
  py = mix(py, (index ? 94 : 100) + 2 * wave(time, 0.76), trek.sail);
  return {
    leg,
    px,
    py,
    dx,
    toe: run ? mix(toe, index ? -20 : 63, hopHeight) : mix(toe, index ? 2 : 29, trek.sail),
    ground: (ground || trek.slide > 0.2) && hopHeight < 0.1 && trek.sail < 0.24,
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
  const run = kind === "run",
    photo = kind === "photo";
  const hx = run ? 54 : photo ? 55 : 59,
    hy = run ? 66 : photo ? 70 : 71;
  const d = drive * (1 - trek.sail) * (1 - trek.slide),
    swing = Math.cos(fullTurn * footCycle) * d,
    step = Math.sin(footCycle * fullTurn * 2);
  const grade = clamp(
    (trailY(x + direction * 14 * u) - trailY(x - direction * 14 * u)) / (28 * u),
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
  const brake = beat(now - arrive, 0, 0.088, 0.108, 0.39);
  const rebound = beat(now - landed, 0.07, 0.17, 0.19, 0.35);
  const settle = run ? rebound : beat(now - arrive, 0.1, 0.235, 0.25, 0.49);
  const legs = [0, 1].map((i) => footPlan(i, x, hx, run, d, footCycle, lift));
  let height = mix(
    hy + (run ? -0.8 : -1.85) + breath * 0.53,
    (run ? 65.6 : 68.7) + stomp - air * 4,
    d
  );
  for (const foot of legs)
    if (foot.ground || d < 0.33) height = Math.max(height, foot.py - foot.tip);
  const lean = handoff && trek.entering && roaming() ? phase(now - trek.diveAt, -0.142, 0) : 0;
  const duck =
    lift * 4.6 + unwind * 4 + launch * 6 + impact * 5 + lean * 7 + brake * 1.65 - settle * 1.15;
  height += duck + 1.8 * trek.climb + 2.4 * trek.slide;
  height = mix(height, 69, trek.sail);
  // Feet lock to the surveyed slope. Let the hips absorb the last few
  // pixels so a ledge does not shake the whole upper body.
  height = clamp(followPose(rig, "hips", height, run ? 52 : 39), height - 0.95, height + 1.6);
  const inclination = run ? mix(-14, 2, d) + unwind * 22 : photo ? lift * 4 : 3 * d;
  const gust = crosswind(now, x);
  const posture = followPose(
    rig,
    "lean",
    inclination +
      brake * 3.1 -
      settle * 1.8 +
      lean * 27 -
      gust * (photo ? 1 : 2.8) -
      grade * 12 * d +
      (run ? -5 : 7) * trek.climb -
      13 * trek.sail -
      7 * trek.slide +
      0.9 * breath +
      (run ? speedUp * 7 + launch * 10 + impact * 9 - 6 * hopHeight : 0),
    run ? 35 : 25
  );
  if (rig.hair)
    tr(
      rig.hair,
      rot(
        followPose(
          rig,
          "wind",
          5 * d * wave(footCycle - 0.09, 2) +
            12 * speedUp +
            15 * hopHeight -
            10 * impact -
            11 * gust -
            4 * brake,
          24
        ),
        -10,
        0
      )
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
    // On a short halt, adjust the pack. Save the longer lookout for
    // a viewpoint where there is time to lower the hand before walking.
    const scan = restUntil - arrive > 2.6 ? beat(t, 0.65, 1.36, 2.1, 2.6) : 0;
    const scout = Math.max(scan * 0.97, peekLevel) * (1 - trek.climb) * (1 - trek.sail);
    const ahead = clamp((trailY(x + direction * u * 32) - trailY(x)) / u, -12, 12);
    const gazeAngle =
      gaze * 0.8 - 11 * scout + pull * 6 - 1.6 * step * d - posture * 0.4 + ahead * d * 0.36;
    tr(rig.head, rot(followPose(rig, "look", gazeAngle, 19), 60, 41));
    const packSwing = wave(footCycle - 0.063, 2) * d;
    const strap = followPose(rig, "strapRise", pull, 18);
    tr(
      rig.bag,
      shift(
        -0.94 * packSwing + 1.25 * brake,
        -3.1 * strap + packSwing * 1.5 + 1.7 * brake - 0.9 * settle
      ) +
        " " +
        rot(swing * 3.1 - strap * 6 + 2.6 * brake - 1.7 * settle, 47, 40)
    );
    tr(rig.tug, shift(1.7 * pull, -1.7 * pull) + " " + rot(-14 * pull - 2.7 * swing, 46, 49));
    const a = ((-26 * swing + 4 * breath) * Math.PI) / 180;
    const steer = (focusY - 0.2) * 2;
    let ex =
      mix(69 + Math.cos(a) * 9 - Math.sin(a) * 14, 88, scout) + 4 * Math.sin(scout * Math.PI);
    let ey = mix(46 + Math.sin(a) * 9 + Math.cos(a) * 14, 43 + steer, scout);
    let wx =
      mix(69 + Math.cos(a) * 6 - Math.sin(a) * 25, 79, scout) + 7 * Math.sin(scout * Math.PI);
    let wy = mix(46 + Math.sin(a) * 6 + Math.cos(a) * 25, 23 + steer, scout);
    if (trek.climb > 0 || trek.sail > 0) {
      const far = climbingArm(x, [69, 46], true, hx, hy, height, posture);
      ex = mix(mix(ex, far.ex, trek.climb), 84, trek.sail);
      ey = mix(mix(ey, far.ey, trek.climb), 47, trek.sail);
      wx = mix(mix(wx, far.wx, trek.climb), 84, trek.sail);
      wy = mix(mix(wy, far.wy, trek.climb), 29, trek.sail);
    }
    travelGrip(x, hx, hy, height, posture);
    setSVG(b[0], "stroke", trek.climb > 0.38 && nightInk() ? "#468a66" : "#164434");
    setSVG(b[0], "d", "M69 46L" + round(ex) + " " + round(ey) + "L" + round(wx) + " " + round(wy));
    setSVG(
      b[1],
      "d",
      "M" +
        round(wx) +
        " " +
        round(wy) +
        "l" +
        round(-0.5 + 7 * scout) +
        " " +
        round(3 - 4 * scout - 5.7 * trek.climb)
    );
    if (scout > 0.3 && rig.body.lastElementChild !== b[1]) {
      rig.body.append(b[0], b[1]);
    } else if (scout <= 0.3 && rig.body.firstElementChild !== b[0]) {
      rig.body.prepend(b[0], b[1]);
    }
  } else if (photo) photograph(now);
  else if (run) runner(now, unwind, posture, x, hx, hy, height);
}
function cameraParts(figure) {
  return {
    camera: [...$(".scope", figure).children],
    finger: $(".finger", figure),
    glint: $(".glint", figure),
    strap: $(".strap", figure),
  };
}
function photograph(now) {
  const reading =
    frozen() || reel ? 0 : beat((now - startTime) % 12, 0.35, 1.03, 1.76, 2.51) * (1 - lift);
  poseCamera(rig, now, lift, frameAim, reading);
}
function poseCamera(parts, now, lift, frameAim, reading) {
  const c = parts.camera,
    b = parts.chest;
  // The head finds the frame first. The strap follows the weight of the
  // camera, catches at eye level, then settles against the chest.
  const elapsed = clamp(now - (parts.at ?? now), 0, 0.064);
  parts.at = now;
  const a = smooth(lift);
  const hand = phase(a, 0.1, 0.95) * 0.64;
  const lag = followPose(parts, "strapHeight", a, 10, elapsed);
  const eye = mix(lift, phase(lift, 0, 0.75), 0.7);
  const breath = wave(now, 0.41);
  const cx = mix(76 + reading * 4, 80.8, a) + Math.sin(a * Math.PI) * 4;
  const cy = mix(58 + breath * 0.8 - reading * 6.2, 31.8, a);
  const angle = mix(11 + reading * 13, frameAim, a);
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
  const slack = clamp((a - lag) * 14, -5, 5) + breath * 1.1 * (1 - a);
  setSVG(
    parts.strap,
    "d",
    "M47 43Q" +
      round(58 + slack) +
      " " +
      round(84 - lag * 17 + slack) +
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
  tr(parts.finger, shift(0.4 * hand, hand * 0.98));
  tr(parts.glint, shift(0.38 * reading, -0.72 * a));
  tr(
    parts.head,
    rot(-17 * eye + 0.39 * frameAim * eye + 13 * reading + 1.36 * breath * (1 - 0.82 * eye), 58, 42)
  );
}
function runner(now, unwind, posture, x, hx, hy, height) {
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
    if (trek.climb > 0) {
      const grip = climbingArm(x, [sx, sy], !near, hx, hy, height, posture);
      ex = mix(ex, grip.ex, trek.climb);
      ey = mix(ey, grip.ey, trek.climb);
      wx = mix(wx, grip.wx, trek.climb);
      wy = mix(wy, grip.wy, trek.climb);
    }
    if (trek.slide > 0) {
      ex = mix(ex, near ? 41 : 85, trek.slide);
      ey = mix(ey, near ? 53 : 43, trek.slide);
      wx = mix(wx, near ? 25 : 98, trek.slide);
      wy = mix(wy, near ? 50 : 34, trek.slide);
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
  setSVG(rig.watch, "cx", round(wx));
  setSVG(rig.watch, "cy", round(wy));
  tr(
    rig.head,
    rot(
      followPose(
        rig,
        "look",
        checking * 29 - 6 * drive + 1.6 * wave(now, 0.83) - posture * 0.63 + unwind * 10,
        22
      ),
      70,
      38
    )
  );
}

// The footer uses the same camera and arm geometry as the landscape, on its own clock.
function installCreditPhotographer() {
  const credit = $("#photoEnd .creditEnd");
  const parts = {
    ...cameraParts(credit),
    chest: $(".body", credit).children,
    head: $(".nod", credit),
  };
  const body = $(".body", credit);
  let visible = false,
    frame = 0,
    start = 0;
  function drawPose(now) {
    const t = (now - start) / 1000;
    const cycle = t * 1.24;
    if (cycle >= 5.2) {
      body.removeAttribute("transform");
      poseCamera(parts, 0, 0, 0, 0);
      return;
    }
    const raised = beat(cycle, 0.18, 0.8, 1.65, 2.35);
    const checking = beat(cycle, 2.8, 3.55, 4.35, 5.1);
    // Keep his feet planted as he leans in, takes a shot and checks the screen.
    tr(body, rot(2.5 * raised + 4 * checking + 1.4 * wave(t, 2 / 7), 55, 70));
    poseCamera(parts, t, raised, -6, checking);
    frame = requestAnimationFrame(drawPose);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && !isPaused && !reduced.matches) {
      start = performance.now();
      frame = requestAnimationFrame(drawPose);
    } else {
      body.removeAttribute("transform");
      poseCamera(parts, 0, 0, 0, 0);
    }
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(credit);
  document.addEventListener("visibilitychange", sync);
  nextSeries.addEventListener("pointerenter", sync);
  nextSeries.addEventListener("focus", sync);
  return sync;
}
const syncCreditPhoto = installCreditPhotographer();
