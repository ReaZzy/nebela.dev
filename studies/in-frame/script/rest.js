// The skyline comes from the same photograph as the print. Clip the light
// against its outline, leaving the letters and the reading pane untouched.
const sunTarget = document.createElement("span");
sunTarget.className = "sunTarget";
sunTarget.ariaHidden = true;
vista.append(sunTarget);
let sky;
function resetSky() {
  sky = {
    start: time,
    at: 0,
    from: 0,
    to: 0,
    dusk: 0,
    x: 0.765,
    target: 0.765,
    drag: null,
    duration: 3.85,
  };
  sunTarget.hidden = true;
}
function restPose() {
  resetSky();
  sky.x = sky.target = progress > 0.59 ? 0.26 : pick === 0 ? 0.655 : pick === 3 ? 0.74 : 0.785;
}
function sunTo(to) {
  sky.at = time;
  sky.from = sky.dusk;
  sky.to = to;
  sky.duration = to ? 3.72 : 1.75;
  if (frozen()) {
    sky.dusk = sky.from = to;
    drawFrame(0);
  } else switchSound("stretch");
}
function touchSky(x) {
  sky.drag = { start: x, from: sky.x, moved: false };
}
function moveSun(x) {
  const start = sky.drag;
  if (!start || (Math.abs(x - start.start) * W < 4 && !start.moved)) return;
  if (!start.moved) {
    start.moved = true;
    if (sky.to || sky.dusk > 0.5) sunTo(0);
  }
  sky.target = clamp(start.from + x - start.start, 0.07, 0.93);
  if (frozen()) {
    sky.x = sky.target;
    drawFrame(0);
  }
}
function releaseSky(cancel = false) {
  const drag = sky.drag;
  sky.drag = null;
  if (drag && !cancel && !drag.moved) sunTo(sky.to === 1 ? 0 : 1);
}
function nudgeSun(sign) {
  if (sky.to) sunTo(0);
  sky.target = clamp(sky.target + sign * 0.068, 0.07, 0.93);
  if (frozen()) {
    sky.x = sky.target;
    drawFrame(0);
  }
}
function sunset(now) {
  if (readingNow() || !rim?.length) {
    sunTarget.hidden = true;
    return;
  }
  const ease = phase(now, sky.at, sky.at + sky.duration);
  if (!isPaused) sky.dusk = mix(sky.from, sky.to, ease);
  const dusk = sky.dusk;
  const fade = frozen() ? 1 : phase(now - sky.start, 0.06, 0.64);
  sky.x = spring(sky.x, sky.target, sky.drag ? 19 : 8, dt);
  const rad = clamp(Math.min(W * 0.046, 21 * u), 10, 44);
  const x = sky.x * W;
  const y0 = groundAt(x) - 1;
  const altitude = rad * 1.61 + Math.min(14 * u, 10);
  const y = y0 - altitude + (altitude + rad * 1.29) * dusk;
  const r = rad * (1 - 0.05 * dusk);
  const warmth = 0.68 + 0.32 * beat(dusk, 0.1, 0.59, 0.78, 1);
  const d = nightInk();
  const halo = clamp(r * 6.2, 45, W * 0.47);
  sunTarget.hidden = dusk > 0.91;
  sunTarget.style.cssText =
    "left:" + x + "px;top:" + y + "px;width:" + Math.max(44, r * 2.35) + "px;aspect-ratio:1";
  bg.save();
  bg.beginPath();
  bg.moveTo(0, -ctxTop);
  bg.lineTo(W, -ctxTop);
  for (let i = W - 1; i >= 0; i--) bg.lineTo(i, rim[i]);
  bg.closePath();
  bg.clip();
  const haze = bg.createRadialGradient(x, y, 0, x, y, halo);
  haze.addColorStop(0, d ? "#f7a4538f" : "#fd974380");
  haze.addColorStop(0.26, d ? "#fa794d4f" : "#f282464d");
  haze.addColorStop(0.64, d ? "#ff78511e" : "#ffa56f23");
  haze.addColorStop(1, "#ed724900");
  bg.globalAlpha = fade * warmth * (1 - dusk * 0.52);
  bg.fillStyle = haze;
  bg.fillRect(x - halo, y - halo, 2 * halo, 2 * halo);
  const light = bg.createLinearGradient(0, y - r, 0, y + r);
  light.addColorStop(0, d ? "#ffe5a7" : "#ffc165");
  light.addColorStop(1, d ? "#ff8849" : "#ef713e");
  bg.globalAlpha = fade;
  bg.fillStyle = light;
  bg.beginPath();
  bg.arc(x, y, r, 0, fullTurn);
  bg.fill();
  bg.restore();
}
function repose(now) {
  sunset(now);
  const age = now - startTime,
    quiet = readingNow();
  const v = quiet ? 1 : sky.dusk;
  const breath = wave(age + 0.3, 0.199);
  const settle = phase(v, 0.21, 0.97);
  const stretch = beat(v, 0.035, 0.23, 0.36, 0.78);
  const reach = phase(v, 0.05, 0.69);
  const toes = -71 + 2.35 * wave(age, 0.54) - stretch * 16 + settle * 19;
  const height = 98;
  tr(rig.heel, shift(104, height) + " rotate(" + round(toes) + ")");
  // Rest the second arm behind the head. As the chest settles, let the knee drop.
  const kneeX = 77 + 3.1 * stretch + 2 * settle,
    kneeY = 73 + 9 * settle - 1.6 * stretch;
  const foot = 91 + 4.4 * settle + 2 * stretch;
  setSVG(rig.bentLeg, "d", "M60 96L" + xy(kneeX, kneeY) + "L" + xy(foot, 99));
  tr(rig.otherShoe, shift(foot, 99) + " rotate(" + round(-5 * stretch) + ")");
  setSVG(
    rig.crease,
    "d",
    "M59 99L" + xy(65 + 2 * settle, 86 + 3 * settle) + "M" + xy(kneeX - 1, kneeY + 5) + "l4 -2"
  );
  const shoulderY = -0.69 * breath + settle - 1.5 * stretch;
  tr(rig.body, shift(0, shoulderY));
  tr(rig.bag, shift(0, -0.16 * breath) + " " + rot(settle * 1.2, 22, 101));
  const ax = mix(62, 23, reach) + stretch * 3;
  const ay = mix(83, 78, reach) - 19 * Math.sin(Math.PI * reach) + breath * 0.45;
  const ex = mix(51, 26, reach) - stretch * 4,
    ey = mix(92, 94, reach) - 8 * Math.sin(reach * Math.PI);
  const handAngle = reach * -1.94 - 0.48;
  const hx = ax + 5 * Math.cos(handAngle),
    hy = ay + 5 * Math.sin(handAngle);
  for (const segment of rig.hand.slice(0, 2))
    setSVG(segment, "d", "M40 85Q" + xy(ex - 5, ey + 1) + " " + xy(ex, ey) + "L" + xy(ax, ay));
  setSVG(rig.hand[2], "d", "M" + xy(ax, ay) + "L" + xy(hx, hy));
  setSVG(
    rig.hand[3],
    "d",
    "M" + xy(hx, hy) + "l" + xy(3 * Math.cos(handAngle), 3 * Math.sin(handAngle))
  );
  const glance = clamp((sky.x - progress) * 1.6, -1, 1);
  const closed = quiet ? 1 : Math.max(phase(v, 0.62, 0.91), beat(age % 9, 6.3, 6.65, 7.23, 7.53));
  tr(
    rig.head,
    shift(0, settle * 0.9 - stretch * 1.5) +
      " " +
      rot(4 + glance * 8 - 15 * settle + 1.4 * breath, 33, 81)
  );
  swingEye(1.7);
  setAlpha(rig.eye, 1 - closed);
  setAlpha(rig.shut, closed);
}
