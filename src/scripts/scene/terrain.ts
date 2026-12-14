import { places } from "../../content/terrain";
import {
  pick,
  kind,
  map,
  H,
  u,
  W,
  ctxTop,
  groundAt,
  edge,
  time,
  nightInk,
  fg,
  saveForeground,
  saveBackground,
  crosswind,
  direction,
  rig,
  $,
  flip,
  drive,
  speedUp,
  peekLevel,
  lookY,
  footCycle,
  groundY,
  goal,
  handoff,
  pressed,
  restUntil,
  progress,
  motionOK,
  hopHeight,
  bg,
  typing,
} from "./engine.ts";
import {
  wave,
  phase,
  clamp,
  interp,
  mix,
  out,
  rand,
  fract,
  beat,
  tr,
  shift,
  rot,
  round,
  setSVG,
  fullTurn,
  xy,
  smooth,
  spring,
} from "./math.ts";
import { onFeet } from "./rig.ts";
// All distances in the animation are either source positions in the photograph,
// CSS pixels on the ridge, or strokes in the character's 120-unit sketchbook.
type Stop = { bottom: number; swimmer: boolean };
export interface SeaRig {
  land: SVGGElement;
  swimmer: SVGGElement;
  stroke: SVGElement;
  bones: Element[];
  hair: SVGElement;
  eye: SVGElement;
  clip: SVGElement;
}
const trek = {
  place: "",
  diveAt: -10,
  entering: false,
  stroke: 0,
  spray: [] as { x: number; at: number; power: number }[],
  climb: 0,
  sail: 0,
  flight: null as ReturnType<typeof landingAhead> | null,
  landedAt: -20,
  swimming: false,
  afloat: false,
  slide: 0,
  previous: null as Stop | null,
  last: null as Stop | null,
};
function onLake() {
  return places[pick].id === "water";
}
function onCoast() {
  return places[pick].id === "cliff";
}
const roaming = () =>
  (kind === "travel" || kind === "run") && !document.body.classList.contains("archive");
function inWater(x: number) {
  return onLake() || (onCoast() && x < map.toX(1040));
}
function waterLimit() {
  // Leave the entire silhouette and a small strip of open water visible
  // above the swans. The swimmer follows one level lane, even on ultrawide.
  return Math.min(H - 12 * u, onLake() ? map.toY(800) - 13 * u : Infinity);
}
function surfaceAt(x: number) {
  const coast = onCoast();
  let lane = map.toY(coast ? 928 : 674);
  for (const [, , space] of map.room) lane = Math.max(lane, space + (roaming() ? -12 : 7) * u);
  const chop = 1.65 * u * wave(x / W + (coast ? 0.13 : 0.64));
  if (!roaming() && onLake() && lane > waterLimit()) return trackHeight(x, map.toY(674));
  return Math.min(waterLimit(), lane + chop);
}
function skiffWidth() {
  if (!onCoast()) return 1;
  return Math.min(1, (map.toX(1040) - map.toX(491)) / (143 * u));
}
// Where a high ridge passes behind the caption, take a continuous path a
// little farther down its face. Never move the photograph to clear the type.
function trackHeight(x: number, y: number) {
  const shoulder = 17 * u;
  for (const [left, right, space] of map.room) {
    const away = Math.max(left - x, x - right, 0);
    const line = space + 5 * u - 0.8 * away * phase(away, 0, 45 * u);
    const overlap = Math.max(0, shoulder - Math.abs(y - line));
    y = Math.max(y, line) + (overlap * overlap) / (4 * shoulder);
  }
  return clamp(y, 110 * u - ctxTop, H - 5 * u);
}
const coastalLedge = [
  [1040, 927],
  [1095, 892],
  [1145, 883],
  [1220, 843],
  [1280, 828],
  [1304, 808],
  [1370, 794],
  [1405, 761],
  [1465, 750],
  [1560, 649],
  [1610, 631],
  [1755, 465],
  [1840, 349],
  [1960, 286],
];
// Follow the oblique snow shelf on the near wall, ending at the saddle.
// The negative's top-left edge is the cut of the frame, never a foothold.
const iceLedge = [
  [0, 342],
  [45, 390],
  [74, 402],
  [93, 374],
  [119, 369],
  [159, 397],
  [182, 418],
  [231, 439],
  [263, 476],
  [288, 497],
  [329, 514],
  [375, 541],
  [406, 553],
  [433, 576],
  [459, 607],
  [489, 621],
  [520, 633],
  [530, 628],
];
function trailY(x: number) {
  if (onLake()) return surfaceAt(x);
  if (places[pick].id === "glacier" && map.fromX(x) < 550) {
    // At the saddle, join the shelf to the ice continuously, even when
    // a large screen resolves the small step at the end of the shelf.
    const px = map.fromX(x);
    const contour = groundAt(x);
    const shelf = Math.max(contour, map.toY(interp(iceLedge, px)));
    return trackHeight(x, mix(shelf, contour, phase(px, 518, 550)));
  }
  if (!onCoast()) return trackHeight(x, groundAt(x));
  // Climb out onto the *near* foot of the rock, below the distant horizon.
  const outcrop = map.fromX(x);
  if (outcrop <= 1040) return surfaceAt(x);
  // Footholds low on the near face under the precipitous skyline. The
  // climber follows the grain of the rock, clear of the prints overhead.
  const ledge = interp(coastalLedge, outcrop);
  const trail = trackHeight(x, Math.max(groundAt(x), map.toY(ledge)));
  return mix(surfaceAt(x), trail, phase(outcrop, 1040, 1082));
}
function courseLimits() {
  const pad = Math.max(edge() * W, !roaming() && onLake() ? 67 * u : 0);
  let left = (map?.left ?? 0) + pad;
  let right = (map?.right ?? W) - pad;
  if (map && onLake()) {
    left = Math.max(left, map.toX(282) + (roaming() ? 45 : 66) * u);
    // When the title stack sits low in the frame, keep the skiff west of
    // the birds, leaving the full water channel to the swimmer.
    if (!roaming() && map.room.some(([, , space]) => space + 7 * u > waterLimit()))
      right = Math.min(right, map.toX(1150) - 68 * u);
  }
  if (map && onCoast()) {
    // Stay on the near side of the channel. The fishing boat is in the distance.
    if (roaming()) left = Math.max(left, Math.min(map.toX(515) + 57 * u, map.toX(1040) - 32 * u));
    else {
      const half = 64 * skiffWidth() * u;
      left = Math.max(left, map.toX(491) + half);
      right = Math.min(right, map.toX(1040) - half);
    }
  }
  if (!roaming() && right >= left) return [left / W, right / W];
  if (right < left + 18 * u) {
    const center = clamp((right + left) / 2, pad + 9 * u, W - pad - 9 * u);
    left = center - 9 * u;
    right = center + 9 * u;
  }
  return [left / W, right / W];
}
function onCourse(point: number) {
  return clamp(point, ...courseLimits());
}
function splashAt(x: number, power: number) {
  if (onCoast()) {
    // Foam belongs to the channel, away from the hull and the rock face.
    const inset = 33 * power * u;
    x = clamp(x, map.toX(489) + inset, map.toX(1040) - inset);
  }
  trek.spray.push({ x, at: time, power });
}
function drawSpray() {
  if (!trek.spray.length) return;
  const foam = nightInk() ? "#dcefe8" : "#1d544a";
  saveForeground();
  fg.lineCap = "round";
  for (let k = trek.spray.length - 1; k >= 0; --k) {
    const { x, at, power } = trek.spray[k];
    const age = time - at;
    if (age > 0.84) {
      trek.spray.splice(k, 1);
      continue;
    }
    const y = surfaceAt(x);
    fg.strokeStyle = foam;
    fg.globalAlpha = (1 - phase(age, 0.1, 0.83)) * power * 0.83;
    fg.lineWidth = Math.max(0.9, u * 1.72);
    fg.beginPath();
    fg.ellipse(
      x,
      y + u,
      (6 + 34 * out(age / 0.85)) * u * power,
      (1.4 + age * 3.1) * u * power,
      0,
      0.12,
      3
    );
    fg.stroke();
    for (let i = 0; i < 13 * power; i++) {
      const t = age / (0.18 + (0.14 + 0.23 * rand(i + 8)) * power);
      if (t > 1) continue;
      const dx = (i % 2 ? 1 : -1) * (4 + 30 * rand(i + 63)) * power;
      const h = (9 + rand(i + 15) * 23) * power;
      fg.globalAlpha = 1 - phase(t, 0.7, 1);
      fg.lineWidth = Math.max(0.95, (1.4 + 1.4 * rand(i)) * u);
      fg.beginPath();
      for (const n of [t, Math.min(1, t + 0.035)])
        fg.lineTo(x + dx * (n + 0.18) * u, y - 4 * n * (1 - n) * h * u);
      fg.stroke();
    }
  }
  fg.restore();
}
function contactWake(x: number, y: number, travel: boolean, intensity: number) {
  const paper = !nightInk();
  const width = travel ? 42 : 62 * skiffWidth();
  saveForeground();
  fg.translate(x, y);
  fg.scale(direction * u, u);
  fg.lineCap = "round";
  const waterColor = paper ? "#1e473d" : "#e0f3ef";
  const stroke = (
    s: number,
    dy: number,
    len: number,
    weight: number,
    opacity: number,
    tone: string
  ) => {
    fg.globalAlpha = opacity;
    fg.strokeStyle = tone;
    fg.lineWidth = weight;
    fg.beginPath();
    fg.moveTo(s, dy);
    fg.quadraticCurveTo(s + len * 0.52, dy + 1.6, s + len, dy - 0.8);
    fg.stroke();
  };
  const front = onCoast() && direction > 0 ? clamp((map.toX(1040) - x) / u + 7, 5, width) : width;
  stroke(-width, 0, width + front, 4, 0.66, paper ? "#c5d3c7" : "#142b2e");
  stroke(-width, 0, width + front * 0.83, 1.9, 0.96, waterColor);
  const motion = wave(time, 0.67);
  stroke(-width - 5 * motion, 4, 24 + 6 * motion, 1.43, 0.78, waterColor);
  if (front > 24) stroke(12 + 4 * motion, 3, 14 - 4 * motion, 1.35, 0.76, waterColor);
  if (travel && intensity > 0) {
    for (let i = 0; i < 4; i++) {
      const n = fract(trek.stroke * 1.6 + i / 4);
      stroke(-28 - 47 * n, 1 + 6 * n, 8 + 14 * n, 1.54, intensity * (1 - n), waterColor);
    }
  }
  fg.restore();
}

// One extra pose uses the same face and palette as the standing sketch. The
// SVG waterline clips limbs, hair and torso together, including during a dive.
let crestId = 0;
function seaRig() {
  if (rig.sea) return rig.sea;
  const figure = $(".figure", flip);
  const group = () => document.createElementNS("http://www.w3.org/2000/svg", "g");
  const land = group();
  land.append(...figure.children);
  figure.append(land);
  const swimmer = group();
  const run = kind === "run";
  const id = "crest" + ++crestId;
  swimmer.innerHTML =
    '<defs><clipPath id="' +
    id +
    '"><path d="M-50 -128H170V103Q142 101 106 103T42 103T-50 103Z"/></clipPath></defs>' +
    '<g clip-path="url(#' +
    id +
    ')"><g class="strokePose">' +
    '<path stroke="#77918b" stroke-width="4.7"/>' +
    '<path stroke="#77918b" stroke-width="4.1"/>' +
    '<path stroke="#F3F0E7" stroke-width="4.4"/>' +
    '<path d="M-32 3Q-14 -13 3 -12Q13 -12 16 -1L10 9L-28 12Z" fill="' +
    (run ? "#242c2c" : "#237951") +
    '" stroke="' +
    (run ? "#F3F0E7" : "#a0e9ab") +
    '" stroke-width="2.1"/>' +
    '<path d="M-4 -10L1 -3L8 -10" stroke="#a0e9ab" stroke-width="2.4"/>' +
    "<g/>" +
    '<path stroke="' +
    (run ? "#242c2c" : "#1c5d40") +
    '" stroke-width="7.5"/>' +
    '<path stroke="#F3F0E7" stroke-width="4.8"/>' +
    '<path stroke="' +
    (run ? "#CCF655" : "#83df9e") +
    '" stroke-width="3"/>' +
    "</g></g>";
  const stroke = $<SVGElement>(".strokePose", swimmer);
  const bones = [...stroke.children];
  const face = rig.head.cloneNode(true) as SVGElement;
  face.removeAttribute("transform");
  bones[5].appendChild(face);
  figure.appendChild(swimmer);
  const hair = $<SVGElement>(".hairTail", face),
    eye = $<SVGElement>(".blink", face);
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs");
  defs.innerHTML = '<clipPath id="' + id + 'Bank"><path/></clipPath>';
  figure.prepend(defs);
  const clip = $<SVGElement>("path", defs);
  rig.sea = { land, swimmer, stroke, bones, hair, eye, clip };
  return rig.sea;
}
function swimPose(x: number, y: number, delta: number) {
  const { land, swimmer, stroke, bones, hair, eye } = seaRig();
  land.style.display = "none";
  swimmer.style.display = "";
  const run = kind === "run";
  const age = time - trek.diveAt;
  // A spring out, tip over the crest, then a short underwater pull and release.
  const leap = clamp((age - 0.11) / 0.48);
  const up = 4 * leap * (1 - leap);
  const diveIn = beat(age, 0.51, 0.705, 0.775, 1.12);
  const streamline = beat(age, 0, 0.21, 0.72, 1.08);
  const entering = trek.entering && age < 0.6;
  const entry = entering ? 1 - phase(age, 0.06, 0.58) : 0;
  const through = entering ? 0 : beat(age, 0, 0.06, 0.08, 0.19);
  const jump = (run ? 45 : 36) * up * (1 - entry) + entry * 53;
  const clearance = Math.max(0, 67 + availableRise(x, y, 12 * u) / u);
  const rise = Math.min(jump, clearance) - 38 * diveIn - through * 7;
  const tilt = mix(
    -38 * beat(age, 0.06, 0.18, 0.263, 0.405) + 52 * beat(age, 0.35, 0.53, 0.7, 0.997),
    21,
    entry
  );
  const past = age - delta;
  if (!trek.entering && past < 0.14 && age >= 0.14) splashAt(x - direction * 19 * u, 0.71);
  if (past < 0.56 && age >= 0.56) splashAt(x + direction * 15 * u, 1);
  if (past < 0.926 && age >= 0.926) splashAt(x + direction * 8 * u, 0.44);
  const pull = drive * (1 - streamline);
  const last = trek.stroke;
  trek.stroke += (0.23 + drive * ((run ? 0.63 : 0.43) + 0.29 * speedUp)) * delta;
  const cycle = trek.stroke;
  if (pull > 0.48 && Math.floor((cycle + 0.05) * 2) !== Math.floor((last + 0.05) * 2))
    splashAt(x + direction * 33 * u, 0.35 + 0.14 * speedUp);
  const breath = beat(fract(cycle / 2), 0.29, 0.36, 0.46, 0.56);
  const bob = 1.7 * wave(time, 0.61) + pull * 1.6 * wave(cycle, 2);
  const liftHead = (1 - pull) * (5 + 4 * peekLevel) + 4 * breath + lookY * -1.5;
  const stretch = Math.max(streamline, entry);
  const headY = mix(-13 + 1.75 * pull - liftHead, -10, stretch);
  const headX = mix(13 + 4 * pull, 18.5, stretch);
  tr(stroke, shift(60, 103 - rise + bob) + " " + rot(tilt, 0, 0));
  tr(
    bones[5],
    shift(headX, headY) +
      " " +
      rot(mix(17 * pull - 19 * breath - 10 * peekLevel, 32, stretch), 0, 0) +
      " " +
      shift(run ? -72 : -62, run ? -24 : -25)
  );
  tr(hair, rot(12 * wave(cycle * 2) + 18 * stretch, -10, 0));
  tr(
    eye,
    "scale(1 " +
      round(
        1 -
          0.93 *
            Math.max(
              beat(age, 0.435, 0.56, 0.882, 1.01),
              beat(fract(time * 0.31), 0.971, 0.978, 0.986, 1)
            )
      ) +
      ")"
  );
  for (let i = 0; i < 2; i++) {
    const ph = cycle + i * 0.5;
    const kick = mix(9 - 11 * wave(ph * 3) * pull, (i ? 3 : -6) + 3 * wave(ph * 3), stretch);
    setSVG(
      bones[i + 1],
      "d",
      "M-24 6L-38 " + round(6 + kick * 0.61) + "L-55 " + round(kick - 1) + "l-7 1"
    );
    // Freestyle recovery. The elbow breaks the surface before the wrist, then
    // the hand slides in ahead of the head and pulls beneath the frame.
    const a = ph * fullTurn;
    const ex = mix(13, 18 * Math.cos(a) - 1, pull);
    const ey = mix(4, -4 + 20 * Math.sin(a), pull);
    const wx = mix(23 + 4 * Math.cos(a), 32 * Math.cos(a - 0.28) + 5, pull);
    const wy = mix(4 + 7 * Math.sin(a), 3 + 21 * Math.sin(a - 0.28), pull);
    const path =
      "M-2 -4L" +
      xy(mix(ex, 17, stretch), mix(ey, -1 + (i ? 4 : -3), stretch)) +
      "L" +
      xy(mix(wx, 41, stretch), mix(wy, -3 + (i ? 6 : -4), stretch));
    if (i === 0) setSVG(bones[0], "d", path);
    else {
      for (const b of [bones[6], bones[7]]) setSVG(b, "d", path);
      setSVG(
        bones[8],
        "d",
        "M" + xy(mix(mix(ex, wx, 0.68), 31, stretch), mix(mix(ey, wy, 0.68), 3, stretch)) + "l2 2"
      );
    }
  }
  if (!entering || age > 0.39) contactWake(x, y, true, pull);
}
// The two quiet characters need somewhere dry for a camera and a laptop.
function skiff(x: number, y: number) {
  saveForeground();
  fg.translate(x, y);
  fg.scale(direction * u * skiffWidth(), u);
  fg.lineCap = fg.lineJoin = "round";
  fg.lineWidth = 2.2;
  fg.fillStyle = nightInk() ? "#1b493d" : "#a5dab7";
  fg.strokeStyle = nightInk() ? "#bde6c8" : "#244538";
  fg.beginPath();
  fg.moveTo(-64, -14);
  fg.quadraticCurveTo(9, -8, 66, -17);
  fg.quadraticCurveTo(56, -1, 36, 0);
  fg.lineTo(-45, 0);
  fg.quadraticCurveTo(-55, -1, -64, -14);
  fg.fill();
  fg.stroke();
  fg.beginPath();
  fg.moveTo(32, -9);
  fg.lineTo(49, -11);
  fg.moveTo(-47, -8);
  fg.lineTo(-33, -7);
  fg.stroke();
  fg.restore();
  contactWake(x, y, false, 0);
}

// The same footfall that raises a knee advances the opposite hand. On steep
// rock, solve for a hold on the contour, then convert it to torso coordinates.
function climbingArm(
  x: number,
  shoulder: number[],
  far: boolean,
  hx: number,
  hy: number,
  height: number,
  posture: number
) {
  const phaseOfGrip = fract(footCycle + (far ? 0.5 : 0));
  const contact = 0.57;
  const swing = clamp((phaseOfGrip - contact) / (1 - contact));
  const free = Math.sin(Math.PI * swing);
  const reach = phaseOfGrip < contact ? 1 - phaseOfGrip / contact : smooth(swing);
  const forward = far ? mix(31, 50, reach) - free * 3 : mix(16, 35, reach) - free * 4;
  const [sx, sy] = shoulder;
  const c = Math.cos((posture * Math.PI) / 180),
    s = Math.sin((posture * Math.PI) / 180);
  const lip = groundAt(x + forward * u * direction);
  const shelf = far ? 56 - 34 * reach : 68 - 22 * reach;
  const worldY = Math.max(far ? 18 : 46, Math.max(102 + (lip - groundY) / u, shelf) - free * 9);
  const dx = 60 + forward - hx,
    dy = worldY - height;
  const ax = dx * c + dy * s + hx - sx,
    ay = -dx * s + dy * c + hy - sy;
  const length = Math.hypot(ax, ay) || 1;
  const span = Math.min(length, far ? 39 : 36);
  const bend = Math.sqrt(Math.max(6, 18.75 ** 2 - (span / 2) ** 2));
  const wx = sx + (span * ax) / length,
    wy = sy + (span * ay) / length;
  return {
    ex: (sx + wx) / 2 - (bend * ay) / length,
    ey: (sy + wy) / 2 + (bend * ax) / length,
    wx,
    wy,
  };
}
function legLength(run: boolean) {
  return (run ? 116 : 63) * (1 - (run ? 0.5 : 0.38) * trek.climb);
}
function availableRise(x: number, y: number, halfWidth: number) {
  let cap = y + ctxTop - 110 * u;
  for (const [left, right, space] of map.room) {
    const away = Math.max(left - x - halfWidth, x - halfWidth - right, 0);
    cap = Math.min(cap, y - space - 4 * u + away * 0.6);
  }
  return cap;
}
// Look down the actual route, stopping at the requested destination. A
// single crag or a shallow dip should cost a step, never a deployment.
function landingAhead(x: number, y: number) {
  const reach = Math.min(120, Math.abs(goal * W - x) / u);
  if (reach < 47) return null;
  const drop = (n: number) => (trailY(x + direction * n * u) - y) / u;
  if (drop(32) < 10) return null;
  let fall = 0,
    span = 0;
  for (let d = 14; d < reach + 14; d += 14) {
    const at = Math.min(d, reach);
    const level = drop(at);
    if (level < fall - 6) break;
    if (level >= fall) {
      fall = level;
      span = at;
    }
  }
  if (fall < 45 || span < 42 || fall < span * 0.4) return null;
  return { side: direction, end: (x + direction * span * u) / W };
}
function glide(x: number, y: number, delta: number) {
  if (kind !== "travel" || handoff) {
    trek.flight = null;
    return 0;
  }
  const room = availableRise(x, y, 77 * u) / u;
  const moving = !pressed && drive > 0.48 && time > restUntil;
  if (!trek.flight && moving && room > 52 && time - trek.landedAt > 9) {
    trek.flight = landingAhead(x, y);
  }
  let lift = 0;
  if (trek.flight) {
    const { end, side } = trek.flight;
    const remaining = ((end - progress) * W * side) / u;
    if (!moving || side !== direction || remaining <= 1 || room < 32) {
      trek.flight = null;
      trek.landedAt = time;
    } else lift = phase(remaining, 0, 30);
  }
  const support = spring(trek.sail, lift, lift > trek.sail ? 6.4 : 7, delta);
  return Math.min(support, phase(room, 24, 55), clamp((room + 10) / 89));
}
function terrainStep(x: number, y: number, delta: number, wet: boolean) {
  if (
    wet &&
    !trek.swimming &&
    !handoff &&
    roaming() &&
    time - trek.diveAt > 1.1 &&
    onCoast() &&
    direction < 0 &&
    motionOK()
  ) {
    trek.diveAt = time;
    trek.entering = true;
  }
  trek.swimming = wet && roaming();
  trek.afloat = wet && !roaming();
  const rock =
    !wet && roaming() && ["saxer", "cliff", "evening", "glacier"].includes(places[pick].id);
  if (!rock) {
    trek.flight = null;
    trek.climb = trek.sail = trek.slide = 0;
    return 0;
  }
  const front = (n: number) => trailY(x + direction * n * u);
  const slope = (front(27) - front(-10)) / (37 * u);
  const faceSlope =
    (groundAt(x - 12 * direction * u) - groundAt(x + 30 * direction * u)) / (42 * u);
  const uphill =
    Math.max(phase(-slope, 0.22, 0.75), phase(faceSlope, 0.36, 0.86)) * (1 - hopHeight);
  const speed = phase(drive, 0.1, 0.76);
  const amount = uphill * (0.6 + 0.4 * speed);
  trek.climb = delta ? spring(trek.climb, amount, 13, delta) : amount;
  trek.sail = glide(x, y, delta);
  const ice = roaming() && places[pick].id === "glacier" && !handoff;
  const coast = ice
    ? speed * phase(slope, 0.04, 0.32) * (1 - hopHeight) * (kind === "run" ? 1 : 0.55)
    : 0;
  trek.slide = ice ? spring(trek.slide, coast, 7, delta) : 0;
  return trek.sail * (27 + 1.9 * wave(time, 0.54)) * u;
}
function canopy(x: number, baseY: number, spread: number) {
  if (spread < 0.015) return;
  const roll = wave(time, 0.5) * 0.045;
  bg.save();
  bg.translate(x, baseY);
  bg.scale(direction * u, u);
  const top = 13 - 49 * spread;
  const width = 69 * spread;
  const dx = -18 + 12 * spread;
  bg.lineCap = bg.lineJoin = "round";
  bg.globalAlpha = phase(spread, 0.01, 0.46);
  const cord = (i: number, start: number, end: number) => {
    const sx = dx + i * width;
    bg.beginPath();
    bg.moveTo(start, end);
    bg.lineTo(sx, top + (11 * i * i + roll * i * 69) * spread);
    bg.lineWidth = 1.5;
    bg.strokeStyle = nightInk() ? "#d1e5d7" : "#27483c";
    bg.stroke();
  };
  cord(-0.92, -20, 47);
  cord(-0.46, -20, 47);
  cord(0.57, 11, 45);
  cord(0.94, 11, 45);
  bg.translate(dx, top);
  bg.scale(spread, spread);
  bg.rotate(roll);
  // A curved, ribbed ram-air wing. The lower seam and suspension lines move
  // with the same bank so the character always hangs from the fabric.
  bg.beginPath();
  bg.moveTo(-70, 18);
  bg.bezierCurveTo(-59, -12, 39, -24, 71, 18);
  bg.quadraticCurveTo(13, -6, -70, 18);
  bg.fillStyle = nightInk() ? "#9adca2" : "#2a7753";
  bg.fill();
  bg.lineWidth = 1.9;
  bg.strokeStyle = nightInk() ? "#d5f1c9" : "#184738";
  bg.stroke();
  bg.beginPath();
  bg.moveTo(-56, 13);
  bg.quadraticCurveTo(-49, -6, -26, -5);
  bg.quadraticCurveTo(-33, -2, -35, 9);
  bg.closePath();
  bg.fillStyle = nightInk() ? "#2d7a55" : "#a4dfa6";
  bg.fill();
  bg.strokeStyle = nightInk() ? "#427e65" : "#a9d8b8";
  bg.lineWidth = 1.6;
  for (const d of [-0.22, 0.11, 0.41, 0.68]) {
    bg.beginPath();
    bg.moveTo(69 * d, -9 + 18 * d * d);
    bg.quadraticCurveTo(68 * d - 1, -3, 71 * d, 5 + 12 * d * d);
    bg.stroke();
  }
  bg.restore();
}
function iceSkim(x: number, y: number) {
  const n = trek.slide;
  if (n < 0.04) return;
  saveForeground();
  fg.translate(x, y);
  fg.scale(direction * u, u);
  fg.globalAlpha = n;
  fg.rotate(Math.atan2(trailY(x + direction * u * 22) - trailY(x - direction * u * 22), 44 * u));
  fg.strokeStyle = nightInk() ? "#dbefeb" : "#2b5363";
  fg.lineCap = "round";
  for (let i = 0; i < 8; i++) {
    const t = fract(i * 0.34 + time * 1.9);
    const h = 4 * t * (1 - t) * (4 + 17 * rand(i));
    fg.lineWidth = 1.05 + 1.34 * rand(i + 8);
    fg.globalAlpha = n * (1 - t);
    fg.beginPath();
    fg.moveTo(-13 - 47 * t, 2 - h);
    fg.lineTo(-14 - 47 * t, 1 - h);
    fg.stroke();
  }
  fg.restore();
}
function landPose(x: number, y: number) {
  const leaving = handoff && trek.previous?.swimmer && roaming();
  const shore = leaving
    ? 1 - phase(handoff!.elapsed, 0.06, 0.69)
    : !handoff && onCoast() && roaming() && direction > 0
      ? 1 - phase(x, map.toX(1040), map.toX(1040) + 36 * u)
      : 0;
  if (shore > 0 && !rig.sea) seaRig();
  if (rig.sea) {
    const { land, swimmer, clip } = rig.sea;
    land.style.display = "";
    swimmer.style.display = "none";
    if (shore > 0) {
      // The near bank occludes boots, knees, waist and finally the wake.
      const dip = shore * 65;
      tr(land, shift(0, dip));
      const level = leaving ? y : surfaceAt(x);
      const lip = 103 - dip + (level - y) / u;
      setSVG(clip, "d", "M-50 -128H170V" + round(lip) + "H-50Z");
      land.setAttribute("clip-path", "url(#" + clip.parentElement!.id + ")");
      if (shore > 0.45) contactWake(x, level, true, shore);
    } else {
      land.removeAttribute("transform");
      land.removeAttribute("clip-path");
    }
  }
  if (kind === "code") typing(time, x);
  else onFeet(x, time);
  if (trek.afloat) skiff(x, y);
  if (trek.slide > 0) iceSkim(x, y);
}
function travelGrip(x: number, hx: number, hy: number, height: number, posture: number) {
  const grip = climbingArm(x, [46, 50], false, hx, hy, height, posture);
  const climb = trek.climb;
  const ex = mix(mix(42, grip.ex, climb), 32, trek.sail);
  const ey = mix(mix(65, grip.ey, climb), 49, trek.sail);
  const wx = mix(mix(55, grip.wx, climb), 36, trek.sail);
  const wy = mix(mix(53, grip.wy, climb), 32, trek.sail);
  const path =
    "M46 50Q" +
    xy(mix(41, (46 + ex) / 2, climb), mix(55, (50 + ey) / 2, climb)) +
    " " +
    xy(ex, ey) +
    "L" +
    xy(wx, wy);
  const [hem, sleeve, cuff, hand] = rig.tug.children;
  setSVG(hem, "d", path);
  setSVG(sleeve, "d", path);
  const d = Math.hypot(wx - ex, wy - ey) || 1;
  const dx = (wx - ex) / d,
    dy = (wy - ey) / d;
  setSVG(
    cuff,
    "d",
    "M" + xy(wx - 6 * dx + 2 * dy, wy - 6 * dy - 2 * dx) + "l" + xy(-4 * dy, 4 * dx)
  );
  setSVG(hand, "d", "M" + xy(wx, wy) + "l" + xy(2 * dx, 2 * dy));
}

function terrainAtmosphere(x: number, y: number, baseY: number) {
  if (handoff || !map) return;
  const id = places[pick].id;
  const dark = nightInk();
  const sourceX = map.fromX(x);

  // Alpine dusk: warm sunset backlight halo as the actor crosses the bright saddle.
  if (id === "evening") {
    const saddle = beat(sourceX, 820, 1080, 1520, 1740);
    if (saddle > 0.02) {
      saveBackground();
      const gy = baseY + 56 * u;
      const r = 46 * u;
      const g = bg.createRadialGradient(x, gy, 0, x, gy, r);
      g.addColorStop(0, "rgba(255, 168, 106, " + (dark ? 0.28 : 0.18) * saddle + ")");
      g.addColorStop(0.55, "rgba(255, 138, 86, " + (dark ? 0.12 : 0.07) * saddle + ")");
      g.addColorStop(1, "rgba(255, 138, 86, 0)");
      bg.fillStyle = g;
      bg.fillRect(x - r, gy - r, r * 2, r * 2);
      bg.restore();
    }
  }

  // Irish hills: soft directional ground shadow stretching leftward away from the low sun.
  if (id === "sunlight" && !trek.swimming && hopHeight < 0.05) {
    saveBackground();
    bg.translate(x - 16 * u, y + 1.5 * u);
    bg.globalAlpha = dark ? 0.36 : 0.22;
    bg.fillStyle = dark ? "#0b140d" : "#2f3d21";
    bg.beginPath();
    bg.ellipse(0, 0, 26 * u, 2.2 * u, 0, 0, fullTurn);
    bg.fill();
    bg.restore();
  }

  // Steep rock/ice climbing: tiny dislodged dust or snow flecks beneath the boots.
  if (trek.climb > 0.42 && drive > 0.15 && !trek.swimming) {
    saveForeground();
    fg.fillStyle = id === "glacier" ? (dark ? "#dcf6ff" : "#5e8599") : dark ? "#b9c7c2" : "#3a4c47";
    const strength = phase(trek.climb, 0.42, 0.85) * phase(drive, 0.15, 0.7);
    for (let i = 0; i < 4; i++) {
      const p = fract(time * 1.45 + i * 0.25 + rand(i + 40));
      const r = rand(i + 12);
      const px = x - direction * (6 + 16 * p + 8 * r) * u;
      const py = y + (p * p * 18 - 4 * p * (1 - p) * 6) * u;
      const sz = Math.max(1, (1.1 + 1.1 * r) * u);
      fg.globalAlpha = strength * (1 - p) * 0.72;
      fg.fillRect(px, py, sz, sz);
    }
    fg.restore();
  }

  // Rotorua: foreground steam veil drifting gently over the boots near active vents.
  if (id === "steam" && !trek.swimming) {
    const vents = [190, 543, 810, 1008, 1282];
    let near = 0;
    for (const vx of vents) near = Math.max(near, 1 - phase(Math.abs(sourceX - vx), 45, 195));
    if (near > 0.04) {
      saveForeground();
      for (let i = 0; i < 2; i++) {
        const p = fract(time * 0.26 + i * 0.5);
        const a = near * beat(p, 0, 0.28, 0.58, 1) * (dark ? 0.22 : 0.26);
        if (a <= 0.005) continue;
        const wx = x + (-24 * p + 12 * wave(p + i)) * u;
        const wy = y - (6 + 24 * p) * u;
        const rx = (22 + 18 * p) * u,
          ry = (7 + 8 * p) * u;
        const g = fg.createRadialGradient(wx, wy, 0, wx, wy, rx);
        g.addColorStop(0, "rgba(246, 236, 220, " + a + ")");
        g.addColorStop(1, "rgba(246, 236, 220, 0)");
        fg.fillStyle = g;
        fg.save();
        fg.translate(wx, wy);
        fg.scale(1, ry / rx);
        fg.beginPath();
        fg.arc(0, 0, rx, 0, fullTurn);
        fg.fill();
        fg.restore();
      }
      fg.restore();
    }
  }

  // Glacier & cold coast: rhythmic visible breath puffs drifting in the crosswind.
  if ((id === "glacier" || (id === "cliff" && !trek.swimming)) && !trek.afloat) {
    const cycle = fract(time / 3.4);
    const p = clamp(cycle / 0.52);
    if (p < 1) {
      const a = beat(p, 0, 0.16, 0.42, 1) * (id === "glacier" ? 0.44 : 0.26);
      if (a > 0.008) {
        const windDrift = crosswind(time, x) * direction;
        const bx = x + (direction * (11 + 10 * p) + windDrift * 18 * p) * u;
        const by = baseY + (28 - 9 * p + 2 * wave(p * 1.4)) * u;
        const r = (2.4 + 6.8 * out(p)) * u;
        saveForeground();
        const g = fg.createRadialGradient(bx, by, 0, bx, by, r);
        const rgb = dark ? "225, 246, 255" : "248, 253, 255";
        g.addColorStop(0, "rgba(" + rgb + ", " + a + ")");
        g.addColorStop(1, "rgba(" + rgb + ", 0)");
        fg.fillStyle = g;
        fg.beginPath();
        fg.arc(bx, by, r, 0, fullTurn);
        fg.fill();
        fg.restore();
      }
    }
  }
}

export {
  trek,
  roaming,
  onLake,
  onCoast,
  onCourse,
  inWater,
  surfaceAt,
  courseLimits,
  trailY,
  legLength,
  terrainStep,
  canopy,
  swimPose,
  landPose,
  drawSpray,
  terrainAtmosphere,
  climbingArm,
  travelGrip,
};
