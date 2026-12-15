import type { Place, Frame, Brush, Highlights } from "./types.ts";
interface Weather {
  map: Frame;
  highlights: Highlights;
  x: (n: number) => number;
  y: (n: number) => number;
  dx: number;
  dy: number;
  night: boolean;
  bg: Brush;
  stamp: (
    image: CanvasImageSource,
    x: number,
    y: number,
    w: number,
    h: number,
    opacity: number,
    angle?: number
  ) => void;
  glow: (x: number, y: number, w: number, h: number, color: string, amount: number) => void;
}
import { phase, draw, rand, smooth, fract, wave, beat, out, clamp } from "./math.ts";
import { cloudStamp } from "./texture.ts";
// All locations refer to the same 2000 x 1333 negative as terrain.ts.
// Tie moving ink to the photographed features, even when the crop changes.
function weather(
  map: Frame,
  id: Place["id"],
  bg: Brush,
  ctxTop: number,
  night: boolean,
  highlights: Highlights
) {
  const { W, H, toX: x, toY: y } = map;
  const dx = (x(2000) - x(0)) / 2000;
  const dy = (y(1333) - y(0)) / 1333;
  const make = {
    cottage: fieldWind,
    saxer: passes,
    steam: fumaroles,
    evening: afterglow,
    water: lake,
    cliff: breakers,
    sunlight: grazingLight,
    glacier: spindrift,
  }[id];
  const paint = make({
    map,
    highlights,
    x,
    y,
    dx,
    dy,
    night,
    bg,
    stamp: stampAt.bind(null, bg, W, H, ctxTop),
    glow: glowAt.bind(null, bg),
  });
  // Resample the stationary mask just once at the scene's pixel density.
  const mask = draw(bg.canvas.width, bg.canvas.height, false);
  mask.setTransform(bg.getTransform());
  mask.drawImage(weatherMask(map), 0, 0, W, H);
  return (time: number, alpha: number) => {
    bg.clearRect(0, -ctxTop, W, H + ctxTop);
    bg.save();
    bg.globalAlpha = alpha;
    paint(time);
    bg.globalAlpha = 1;
    bg.globalCompositeOperation = "destination-in";
    bg.resetTransform();
    bg.drawImage(mask.canvas, 0, 0);
    bg.restore();
  };
}

function weatherMask(map: Frame) {
  const { W, H } = map;
  const w = Math.ceil(W / 4),
    h = Math.ceil(H / 4),
    g = draw(w, h);
  const mask = g.createImageData(w, h);
  const falloff = Math.min(42, W * 0.06);
  const top = Math.max(0, map.toY(0));
  for (let j = 0; j < h; j++) {
    const py = ((j + 0.5) * H) / h;
    const strength = phase(py, top, top + falloff);
    for (let i = 0; i < w; i++) {
      const px = ((i + 0.5) * W) / w;
      const edge = phase(Math.min(px, W - px), 5, falloff) * strength;
      mask.data[(j * w + i) * 4 + 3] = 255 * edge * map.strength(px, py);
    }
  }
  g.putImageData(mask, 0, 0);
  return g.canvas;
}

function stampAt(
  bg: Brush,
  W: number,
  H: number,
  ctxTop: number,
  image: CanvasImageSource,
  x: number,
  y: number,
  w: number,
  h: number,
  opacity: number,
  angle = 0
) {
  if (opacity <= 0.002 || x + w < 0 || x - w > W || y + h < -ctxTop || y - h > H) return;
  bg.save();
  bg.globalAlpha *= opacity;
  bg.translate(x, y);
  if (angle) bg.rotate(angle);
  bg.drawImage(image, -w * 0.5, -h * 0.5, w, h);
  bg.restore();
}
function glowAt(
  bg: Brush,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  amount: number
) {
  bg.save();
  bg.translate(x, y);
  bg.scale(w, h);
  bg.globalAlpha *= amount;
  const a = bg.createRadialGradient(0, 0, 0, 0, 0, 1);
  a.addColorStop(0, color);
  a.addColorStop(0.36, color + "82");
  a.addColorStop(1, color + "00");
  bg.fillStyle = a;
  bg.fillRect(-1, -1, 2, 2);
  bg.restore();
}

// Find the highlights once on the selected negative. Only the strength
// of light on a grass tip or wave crest changes. No moving image patches.
function surfaceLight({ x, y, dx, dy, night, map, bg, highlights }: Weather, mode: string) {
  const { H } = map;
  const sea = mode === "cliff",
    water = sea || mode === "water",
    sunset = mode === "sunlight";
  const x0 = map.left,
    y0 = Math.max(0, y(sea ? 822 : water ? 532 : sunset ? 640 : 670));
  const width = Math.min(map.right, x(sea ? 1070 : 2000)) - x0;
  const height = Math.min(H, y(sunset ? 1040 : 1333)) - y0;
  if (width < 8 || height < 8) return () => {};

  const w = Math.min(1500, Math.round(width)),
    h = Math.min(400, Math.round(height));
  const g = draw(w, h);
  // Phase lookup keeps both the initial sample and the live shimmer cheap.
  const sine = Float32Array.from({ length: 1024 }, (_, i) => wave(i / 1024));
  const index = (value: number) => Math.round(value * 1024);
  const sin = (angle: number) => sine[index(angle) & 1023];
  const tint = water ? (night ? 0xc3f0ef : 0xe7fff9) : night ? 0xffdf8d : 0xffefbc;

  // The positions, brightness and wave phases belong to the still image.
  // Cache only those marks, never the full decoded photograph or its mask.
  function sample() {
    function sampleLayer(image: import("./types.ts").Photo) {
      const sx = image.width / (2000 * dx);
      const sy = image.height / (1333 * dy);
      g.drawImage(image, (x0 - x(0)) * sx, (y0 - y(0)) * sy, width * sx, height * sy, 0, 0, w, h);
      return g.getImageData(0, 0, w, h).data;
    }
    const surface = map.matte?.width && sampleLayer(map.matte);
    const photo = sampleLayer(map.pic as import("./types.ts").Photo);
    // Each highlight stores its pixel index, the original float strength
    // and three phases. The 1024-entry sine table only uses ten bits per
    // phase, so the three indices fit losslessly in a single word.
    const taps = new Uint32Array(w * h * 3);
    const strengths = new Float32Array(taps.buffer);
    let count = 0;
    const column = Float32Array.from({ length: w }, (_, i) =>
      map.fromX(x0 + ((i + 0.5) * width) / w)
    );
    const row = Float32Array.from({ length: h }, (_, j) =>
      map.fromY(y0 + ((j + 0.5) * height) / h)
    );
    function openWater(u: number, v: number) {
      if (!sea) {
        // Keep every photographed bird, reflection and marker still.
        return (
          (1 - phase(u, 341, 285) * phase(v, 614, 564)) *
          (1 - beat(u, 1098, 1148, 1383, 1443) * beat(v, 746, 786, 940, 987)) *
          (1 - beat(u, 1526, 1536, 1558, 1576) * beat(v, 552, 570, 642, 672))
        );
      }
      // Leave the launch, buoy, skerries and the rock face untouched.
      return (
        (1 - beat(u, 275, 318, 528, 569) * phase(v, 931, 902)) *
        (1 - beat(u, 249, 262, 294, 308) * beat(v, 936, 952, 982, 996)) *
        (1 - beat(u, 612, 644, 817, 836) * beat(v, 877, 892, 937, 959)) *
        phase(u, 1040 - 92 * beat(v, 868, 946, 993, 1067), 889)
      );
    }
    for (let j = 2; j < h - 2; j++) {
      const fade = phase(j, 1, 11) * phase(h - j, 2, 12);
      for (let i = 2; i < w - 2; i++) {
        const k = (j * w + i) * 4 + 1;
        const l = photo[k];
        const contrast = l - (photo[k - w * 8] + photo[k + w * 8]) * 0.5;
        const tip = water
          ? contrast
          : (l - (photo[k - 8] + photo[k + 8]) * 0.5) * 0.67 + contrast * 0.33;
        let power = phase(tip, 1, sea ? 27 : 21) * phase(l, water ? 67 : 28, water ? 143 : 107);
        if (power < 0.04) continue;
        // Lightroom identifies the actual surface. Leave a small buffer
        // for reflections, spray and the buoy that the water mask includes.
        if (surface) power *= phase(surface[k], water ? 216 : 66, water ? 251 : 239);
        if (water) power *= openWater(column[i], row[j]);
        else if (!sunset) power *= phase(row[j], 720 - column[i] * 0.026, 781 - column[i] * 0.028);
        else power *= phase(column[i], 1690, 918) * phase(row[j], 1024, 937);
        power *= fade * phase(Math.min(i, w - i), 1, 14);
        if (power < 0.04) continue;
        // Interference between oblique wave trains breaks up the
        // light without hard-edged bands travelling over the print.
        const u = column[i],
          v = row[j];
        const distance = v - (sea ? 820 : 531);
        const a = water
          ? 0.46 * Math.sqrt(distance + 18) + u / 861 + 0.14 * sin(u / 405 - v / 226)
          : x(u) / 430 + v / 611 + 0.19 * sin(u / 617 + v / 303);
        const b = water
          ? v / 91 - u / 307 + 0.18 * sin(u / 531 + v / 196)
          : u / 233 - v / 175 + 0.18 * sin(u / 421);
        const c = water ? u / 154 + v / 42 : v / 109 + u / 178;
        taps[count++] = k + 2;
        strengths[count++] = power * (water ? 167 : sunset ? 184 : 117);
        taps[count++] = (index(a) & 1023) | ((index(b) & 1023) << 10) | ((index(c) & 1023) << 20);
      }
    }

    return taps.slice(0, count);
  }
  const taps = (highlights.taps ??= sample());
  const strengths = new Float32Array(taps.buffer);
  const ink = g.createImageData(w, h);
  for (let i = 0; i < taps.length; i += 3) {
    const k = taps[i];
    ink.data[k - 3] = tint >> 16;
    ink.data[k - 2] = (tint >> 8) & 255;
    ink.data[k - 1] = tint & 255;
  }
  // A low swell carries finer capillary waves. Their crests are closer
  // near the horizon. A much broader, slower gust rolls over grass.
  const speed = sea ? 0.47 : water ? 0.315 : 0.39;
  let previous = -1;
  return (t: number, strength = 1) => {
    const frame = Math.floor(t * 30);
    if (frame !== previous) {
      previous = frame;
      const a = index(t * speed),
        b = index(t * speed * 0.74),
        c = index(t * speed * 1.48);
      for (let i = 0; i < taps.length; i += 3) {
        const phases = taps[i + 2];
        const level =
          sine[(a - phases) & 1023] +
          0.71 * sine[(b - (phases >>> 10)) & 1023] +
          0.38 * sine[(c - (phases >>> 20)) & 1023];
        ink.data[taps[i]] = strengths[i + 1] * phase(level, -0.38, 1.99);
      }
      g.putImageData(ink, 0, 0);
    }
    if (strength !== 1) {
      bg.save();
      bg.globalAlpha *= strength;
      bg.drawImage(g.canvas, x0, y0, width, height);
      bg.restore();
    } else {
      bg.drawImage(g.canvas, x0, y0, width, height);
    }
  };
}

function fieldWind(s: Weather) {
  const { x, y, dx, dy, night, bg, glow, stamp } = s;
  const wind = surfaceLight(s, "cottage");
  const cloudShadow = cloudStamp(41, night ? 0x091314 : 0x3b4e49);
  return (t: number) => {
    // A slow cloud shadow drifts across the meadow, dimming the grass highlights briefly.
    const pass = fract(t / 21);
    const dim = 1 - 0.24 * beat(pass, 0.15, 0.42, 0.58, 0.85);
    wind(t, dim);
    stamp(
      cloudShadow,
      x(-260 + pass * 2520),
      y(860 + 35 * wave(pass)),
      980 * dx,
      360 * dy,
      (night ? 0.2 : 0.14) * beat(pass, 0, 0.2, 0.8, 1),
      -0.06
    );
    // Warm lamps, split by the mullions and recessed below the eaves.
    const shade = beat(fract(t / 19), 0.48, 0.53, 0.59, 0.66);
    for (const [cx, cy, width, height, brightness] of [
      [1199, 665, 17, 21, 0.68],
      [1249, 664, 17, 20, 0.79 - shade * 0.32],
      [1462, 660, 19, 17, 0.51],
    ]) {
      const xx = x(cx),
        yy = y(cy),
        w = width * dx,
        h = height * dy;
      const light = brightness + wave(t * 0.135 + cx) * 0.034 + wave(t * 0.21 + cx * 0.27) * 0.032;
      glow(xx, yy, w * 2.1, h * 1.77, "#ffb953", light * (night ? 0.52 : 0.28));
      bg.save();
      bg.globalAlpha *= light * (night ? 0.91 : 0.71);
      bg.fillStyle = night ? "#ffd081" : "#df873a";
      bg.fillRect(xx - w * 0.5, yy - h * 0.5, w * 0.419, h);
      bg.fillRect(xx + w * 0.07, yy - h * 0.5, w * 0.43, h * 0.96);
      bg.restore();
    }
    // Rare warm embers lift out of the right chimney and cool as they drift left.
    if (night) {
      bg.save();
      const baseAlpha = bg.globalAlpha;
      for (let i = 0; i < 3; i++) {
        const p = fract(t * 0.19 + i * 0.37 + rand(i + 12));
        const a = beat(p, 0.02, 0.14, 0.38, 0.82);
        if (a <= 0.01) continue;
        const ex = x(1630 - p * p * 115 - 24 * p * wave(p * 1.7 + i));
        const ey = y(446 - p * 145);
        const r = Math.max(0.8, (1.5 - p * 0.7) * dx * 1.4);
        bg.globalAlpha = baseAlpha * a * 0.82;
        bg.fillStyle = p < 0.38 ? "#ffd080" : "#ff8d4a";
        bg.fillRect(ex - r * 0.5, ey - r * 0.5, r, r);
      }
      bg.restore();
    }
  };
}

// Cloud wells up in the notches, then thins across the face of the towers.
// The western rock face catches a second, lower layer in front of it.
function passes({ x, y, dx, dy, night, bg, stamp, glow }: Weather) {
  const rim = cloudStamp(3, night ? 0xc6deec : 0xe9f3f5);
  const cloud = cloudStamp(17, night ? 0x95b8cc : 0x88a8b2);
  const notches = [
    [392, 566, 325, 195],
    [986, 492, 185, 158],
    [1117, 516, 228, 165],
    [1742, 572, 343, 236],
  ];
  return (t: number) => {
    // Moving breaks of alpine light sweep gently across the limestone spires.
    for (let i = 0; i < 2; i++) {
      const s = fract(t / 24 + i * 0.5);
      const a = beat(s, 0.04, 0.32, 0.68, 0.96);
      glow(
        x(520 + s * 1120),
        y(490 + 38 * wave(s + i * 0.4)),
        310 * dx,
        155 * dy,
        night ? "#a8d8ec" : "#fff7d1",
        a * (night ? 0.12 : 0.16)
      );
    }
    for (const [i, [ox, oy, w, h]] of notches.entries()) {
      const wind = wave(t * 0.038 + i * 0.29);
      stamp(
        cloud,
        x(ox + w * 0.11 * wind),
        y(oy + 22 * wind),
        w * dx,
        h * dy,
        0.33 + 0.095 * wind,
        -0.13
      );
      for (let j = 0; j < 3; j++) {
        const a = fract(t / (8 + i * 0.68) + j / 3 + i * 0.319);
        stamp(
          rim,
          x(ox + w * (0.51 * a - 0.16)),
          y(oy + (0.27 - a * 0.74) * h),
          w * dx * (0.7 + a * 0.48),
          h * dy * (0.3 + a * 0.35),
          0.38 * beat(a, 0, 0.24, 0.53, 1),
          -0.27 + 0.22 * a
        );
      }
    }
    for (let i = 0; i < 4; i++) {
      const q = fract(t / 18 + i / 4);
      stamp(
        i % 2 ? rim : cloud,
        x(277 + q * 770),
        y(645 - 111 * q + wave(q) * 55),
        497 * dx,
        119 * dy,
        0.286 * beat(q, 0, 0.24, 0.68, 1),
        -0.17
      );
    }
    // Two distant alpine choughs wheeling slowly on thermals above the saddle.
    bg.save();
    const baseAlpha = bg.globalAlpha;
    bg.strokeStyle = night ? "#c7dfee" : "#1c3547";
    bg.lineWidth = Math.max(1, 1.35 * dx);
    for (let i = 0; i < 2; i++) {
      const orbit = t * (0.048 + i * 0.011) + i * 0.43;
      const bx = x(1210 + i * 130 + 195 * wave(orbit));
      const by = y(300 + i * 38 + 46 * wave(orbit + 0.25));
      const span = (4.6 - i * 0.8) * Math.max(0.8, dx * 1.6);
      const flap = 0.28 + 0.72 * beat(fract(t * 0.35 + i * 0.5), 0.1, 0.2, 0.32, 0.46);
      const lift = wave(t * 2.4 + i * 0.7) * span * 0.45 * flap;
      const depth = 0.45 + 0.45 * (0.5 + 0.5 * wave(orbit + 0.25));
      bg.globalAlpha = baseAlpha * (night ? 0.52 : 0.62) * depth;
      bg.beginPath();
      bg.moveTo(bx - span, by - lift);
      bg.quadraticCurveTo(bx - span * 0.4, by - span * 0.38, bx, by);
      bg.quadraticCurveTo(bx + span * 0.4, by - span * 0.38, bx + span, by - lift);
      bg.stroke();
    }
    bg.restore();
  };
}

// Five vents, each with a different period and crosswind. A puff leaves the
// vent narrow, rolls back on itself, then spreads as it clears the tree line.
function fumaroles(s: Weather) {
  const { x, y, dx, dy, night, bg, stamp, glow } = s;
  const mist = [cloudStamp(8, 0xffefd8), cloudStamp(18, 0xf1dfc8), cloudStamp(55, 0xdedbcf)];
  const vents = [
    [190, 689, 260, 293, 7.8],
    [543, 620, 165, 362, 5.6],
    [810, 656, 250, 302, 7.2],
    [1008, 564, 160, 368, 6.1],
    [1282, 781, 435, 387, 8.5],
  ];
  return (t: number) => {
    for (const [i, [ox, oy, width, rise, duration]] of vents.entries()) {
      // Subtle geothermal warmth illuminating the base of each vent from below.
      const pulse = 0.5 + 0.5 * wave(t * 0.16 + i * 0.31);
      glow(
        x(ox),
        y(oy + 10),
        width * dx * 0.52,
        dy * 72,
        night ? "#e8a86b" : "#f6cfa1",
        (night ? 0.18 : 0.14) + pulse * 0.08
      );
      for (let j = 0; j < 6; j++) {
        const n = t / duration + j / 6 + i * 0.282,
          age = fract(n),
          seed = rand(Math.floor(n) * 112 + i + j * 42);
        const drift =
          age * (27 * wave(t * 0.12 + i + age * 0.88) - 92 * age) + width * 0.28 * (seed - 0.5);
        const spread = 0.43 + 1.66 * age;
        const alpha = beat(age, 0, 0.22, 0.46, 1) * (night ? 0.44 : 0.64);
        stamp(
          mist[j % 3],
          x(ox + drift),
          y(oy - rise * age),
          width * dx * spread,
          dy * rise * (0.42 + 0.4 * age),
          alpha,
          0.21 * wave(age + i) - 0.12
        );
      }
    }
    // Crisp buoyant vapor motes curling upward through the thickest plumes.
    bg.save();
    const baseAlpha = bg.globalAlpha;
    bg.fillStyle = night ? "#fff3dc" : "#5e574a";
    for (let j = 0; j < 15; j++) {
      const [ox, oy, width, rise, duration] = vents[j % vents.length];
      const p = fract(t / (duration * 0.85) + rand(j + 91));
      const r = rand(j + 17);
      const drift = p * (30 * wave(t * 0.18 + j + p) - 86 * p) + width * 0.36 * (r - 0.5);
      const px = x(ox + drift);
      const py = y(oy - rise * 1.08 * p);
      const size = Math.max(0.9, (0.7 + r * 0.9) * dx * 1.4);
      bg.globalAlpha = baseAlpha * (night ? 0.46 : 0.34) * beat(p, 0.04, 0.24, 0.55, 0.98);
      bg.fillRect(px, py, size, size);
    }
    bg.restore();
  };
}

function afterglow({ x, y, dx, dy, night, bg, stamp, glow }: Weather) {
  const gold = cloudStamp(14, 0xffb073);
  const blue = cloudStamp(12, night ? 0xa999c2 : 0x998ba8);
  const rose = cloudStamp(77, 0xffbd99);
  const stars = [
    [340, 145, 0.7],
    [520, 192, 0.55],
    [710, 158, 0.65],
    [885, 224, 0.6],
    [1045, 165, 0.72],
    [1220, 212, 0.58],
    [1390, 148, 0.75],
    [1560, 198, 0.62],
    [1720, 162, 0.68],
    [1865, 218, 0.55],
    [1475, 278, 1], // Evening star above the saddle
  ];
  return (t: number) => {
    // First twilight stars breathing softly in the deep indigo upper sky.
    if (night) {
      bg.save();
      const baseAlpha = bg.globalAlpha;
      for (const [i, [sx, sy, weight]] of stars.entries()) {
        const twinkle = 0.55 + 0.45 * wave(t * (0.14 + (i % 4) * 0.045) + i * 0.37);
        const px = x(sx),
          py = y(sy);
        if (weight === 1) {
          glow(px, py, 9 * dx, 9 * dy, "#ffe5c2", 0.22 * twinkle);
        }
        const sz = Math.max(1, (0.9 + weight * 0.85) * dx * 1.15);
        bg.globalAlpha = baseAlpha * (0.28 + 0.48 * weight) * twinkle;
        bg.fillStyle = weight === 1 ? "#fff2d6" : "#dfd8f5";
        bg.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
      bg.restore();
    }
    // The light wells in the saddle between two dark slopes. The higher
    // cirrus moves across it faster than the blue haze in the valley.
    const z = wave(t * 0.034),
      light = wave(t * 0.064 + 0.12);
    glow(x(1433), y(498), 273 * dx, 100 * dy, "#ff9251", 0.216 + 0.087 * light);
    // Subtle alpenglow catching the receding mid-ground ridges in sync with the saddle.
    glow(x(1120), y(520), 240 * dx, 54 * dy, "#ff9f6e", 0.11 + 0.055 * light);
    glow(x(1590), y(534), 210 * dx, 48 * dy, "#ffae78", 0.1 + 0.05 * light);
    stamp(gold, x(1240 + z * 104), y(381 + z * 6), 991 * dx, 121 * dy, 0.38, -0.047);
    stamp(rose, x(1505 + z * 122), y(443 + z * 5), 739 * dx, 67 * dy, 0.32, -0.049);
    for (let i = 0; i < 3; i++) {
      const a = fract(t / 13 + i / 3);
      stamp(
        gold,
        x(989 + 580 * a),
        y(427 + 13 * wave(a + 0.45)),
        (390 + 180 * a) * dx,
        87 * dy,
        0.31 * beat(a, 0, 0.27, 0.54, 1),
        -0.12
      );
    }
    for (let i = 0; i < 5; i++) {
      const f = fract(t / 19 + i / 5);
      stamp(
        i % 2 ? blue : rose,
        x(819 + 691 * f),
        y(590 + 27 * wave(f * 0.78) + i * 12),
        501 * dx,
        98 * dy,
        0.34 * beat(f, 0, 0.26, 0.56, 1),
        0.054
      );
    }
  };
}

function lake(s: Weather) {
  const { dx, dy, x, y, night, bg, stamp } = s;
  const reflections = surfaceLight(s, "water");
  const haze = cloudStamp(31, night ? 0xb5dfd9 : 0x84a8ab);
  const veil = cloudStamp(25, night ? 0xd1eee1 : 0xe6eee4);
  const swans = [
    [1198, 892, 5.8, 0],
    [1318, 934, 6.4, 0.42],
  ];
  return (t: number) => {
    // Cold air clings to the far shoreline. A fresh gust lifts its leading
    // edge while fine reflections travel over the open water below.
    const breeze = wave(t * 0.315);
    reflections(t, 0.86 + 0.22 * (0.5 + 0.5 * breeze));
    // Gentle concentric waterline ripples around the two black swans.
    bg.save();
    const baseAlpha = bg.globalAlpha;
    bg.strokeStyle = night ? "#c9eee7" : "#2e5c57";
    bg.lineWidth = Math.max(0.85, 1.15 * dx);
    for (const [sx, sy, period, offset] of swans) {
      for (let k = 0; k < 2; k++) {
        const p = fract(t / period + offset + k * 0.5);
        const a = beat(p, 0, 0.18, 0.42, 1) * (night ? 0.34 : 0.28);
        if (a <= 0.005) continue;
        bg.globalAlpha = baseAlpha * a;
        bg.beginPath();
        bg.ellipse(
          x(sx),
          y(sy),
          (22 + 54 * out(p)) * dx,
          (4.5 + 11 * out(p)) * dy,
          0,
          0.12,
          Math.PI - 0.12
        );
        bg.stroke();
      }
    }
    bg.restore();
    for (let i = 0; i < 4; i++) {
      const a = fract(t / 17 + 0.25 * i);
      stamp(
        i % 2 ? haze : veil,
        x(597 + a * 996),
        y(493 - 26 * wave(a * 0.7) - 5 * breeze),
        (594 + 118 * a) * dx,
        (86 + 15 * breeze) * dy,
        0.29 * beat(a, 0, 0.27, 0.71, 1),
        -0.053 + a * 0.025
      );
    }
    stamp(
      haze,
      x(1549 + 50 * wave(t * 0.039)),
      y(513),
      549 * dx,
      56 * dy,
      0.26 + 0.046 * wave(t * 0.097)
    );
  };
}

function breakers(s: Weather) {
  const { x, y, dx, dy, night, bg, stamp, glow } = s;
  const light = surfaceLight(s, "cliff");
  const foam = cloudStamp(1, 0xe2f6ec);
  const spray = cloudStamp(21, night ? 0xc0e5e9 : 0xd4e6e9);
  const mist = cloudStamp(3, night ? 0x97bcc7 : 0x8da3aa);
  const rocks = [
    [1037, 891, 5.4, 0.15, 1],
    [984, 987, 5.4, 0, 0.83],
    [737, 928, 4.7, 0.75, 0.49],
  ];
  return (t: number) => {
    light(t);
    // The launch is well below the low bank of coastal fog.
    const draft = wave(t * 0.041);
    stamp(
      mist,
      x(928 + 78 * draft),
      y(685 + 39 * draft),
      702 * dx,
      213 * dy,
      0.27 + 0.063 * draft,
      -0.137
    );
    stamp(spray, x(1299 + 85 * draft), y(558 + 43 * draft), 562 * dx, 162 * dy, 0.192, -0.25);
    // Fast wind-driven mist shearing up and off the steep cliff summit.
    for (let i = 0; i < 2; i++) {
      const c = fract(t / 6.2 + i * 0.5);
      stamp(
        spray,
        x(1860 - c * 280),
        y(150 - c * 52 + 12 * wave(c)),
        (260 + 180 * c) * dx,
        (68 + 38 * c) * dy,
        0.18 * beat(c, 0, 0.22, 0.58, 1),
        -0.36
      );
    }
    // Distant fishing launch cabin/mast beacon pulsing softly in dark water.
    const beacon = 0.55 + 0.45 * beat(fract(t / 3.8), 0.08, 0.2, 0.45, 0.65);
    const bx = x(404),
      by = y(834);
    glow(bx, by, 14 * dx, 12 * dy, "#ffd38a", (night ? 0.42 : 0.16) * beacon);
    bg.save();
    bg.globalAlpha *= (night ? 0.92 : 0.45) * beacon;
    bg.fillStyle = "#fff1c7";
    const dot = Math.max(1.2, 1.8 * dx);
    bg.fillRect(bx - dot * 0.5, by - dot * 0.5, dot, dot);
    bg.restore();
    for (const [ox, oy, period, delay, size] of rocks) {
      // A sharp impact, then a slower return of foam around each rock.
      const p = fract(t / period + delay);
      const h = p < 0.39 ? out(p / 0.39) : 1 - smooth((p - 0.39) / 0.61);
      const drift = phase(p, 0.23, 0.87);
      const pulse = beat(p, 0.02, 0.28, 0.435, 0.916);
      stamp(
        foam,
        x(ox - size * (157 * (1 - phase(p, 0, 0.32)) + 79 * drift)),
        y(oy + 5),
        dx * size * (163 + 191 * drift),
        dy * size * (39 + 21 * h),
        beat(p, 0, 0.19, 0.59, 0.98) * 0.96,
        -0.038
      );
      for (let i = 0; i < 4; i++) {
        const f = clamp((p - 0.11 - i * 0.043) * 1.53);
        stamp(
          i === 1 ? foam : spray,
          x(ox + size * (8 - 111 * f + i * 11)),
          y(oy - size * (72 * h - i * 11)),
          dx * size * (72 + 113 * f),
          dy * size * (57 + 126 * h),
          pulse * beat(f, 0, 0.22, 0.52, 0.99) * 0.74,
          0.4 - i * 0.085
        );
      }
      // Crisp ballistic salt-spray droplets thrown upward at wave impact.
      if (p > 0.08 && p < 0.72) {
        bg.save();
        const baseAlpha = bg.globalAlpha;
        bg.fillStyle = night ? "#e6faf8" : "#f4fbfa";
        const dPhase = (p - 0.08) / 0.64;
        for (let i = 0; i < 9; i++) {
          const r = rand(i * 19 + ox);
          const life = clamp((dPhase - r * 0.22) / 0.78);
          if (life <= 0 || life >= 1) continue;
          const arc = 4 * life * (1 - life);
          const px = x(ox - size * (18 + (55 + 75 * r) * life));
          const py = y(oy - size * (arc * (44 + 62 * rand(i + 5)) + 6));
          const sz = Math.max(0.9, (0.9 + 0.9 * r) * dx * size);
          bg.globalAlpha = baseAlpha * (1 - life) * 0.78;
          bg.fillRect(px, py, sz, sz);
        }
        bg.restore();
      }
    }
  };
}

function grazingLight(s: Weather) {
  const { x, y, dx, dy, night, bg, stamp, glow } = s;
  const wind = surfaceLight(s, "sunlight");
  const bank = cloudStamp(109, 0xffcf80);
  const veil = cloudStamp(37, night ? 0x594c52 : 0xbf956f);
  return (t: number) => {
    wind(t);
    const breath = wave(t * 0.051),
      drift = wave(t * 0.025);
    // The glow stays on the same notch, just below the western cloud.
    const xx = x(1606),
      yy = y(616);
    // Soft crepuscular sunbeams fanning leftward across the sunlit hillside.
    bg.save();
    bg.translate(xx, yy);
    for (const [i, [angle, len, spread]] of [
      [-0.22, 620, 74],
      [-0.36, 760, 96],
      [-0.52, 540, 68],
    ].entries()) {
      const sway = angle + 0.02 * wave(t * 0.04 + i * 0.33);
      const beamAlpha = (night ? 0.075 : 0.095) * (0.78 + 0.22 * wave(t * 0.07 + i * 0.4));
      bg.save();
      bg.rotate(sway);
      const grad = bg.createLinearGradient(0, 0, -len * dx, 0);
      grad.addColorStop(0, "rgba(255, 232, 158, " + beamAlpha + ")");
      grad.addColorStop(0.55, "rgba(255, 198, 102, " + beamAlpha * 0.45 + ")");
      grad.addColorStop(1, "rgba(255, 198, 102, 0)");
      bg.fillStyle = grad;
      bg.beginPath();
      bg.moveTo(0, -10 * dy);
      bg.lineTo(-len * dx, -spread * dy);
      bg.lineTo(-len * dx, spread * dy);
      bg.lineTo(0, 10 * dy);
      bg.closePath();
      bg.fill();
      bg.restore();
    }
    bg.restore();
    glow(xx, yy, dx * 345, dy * 142, "#ffb84f", 0.33 + breath * 0.076);
    glow(xx, yy, dx * 116, dy * 51, "#fff4b1", 0.45 + breath * 0.095);
    stamp(bank, x(1510 + drift * 106), y(528), 870 * dx, 102 * dy, 0.28, 0.06);
    stamp(veil, x(1351 + drift * 104), y(478), 720 * dx, 89 * dy, 0.25 + 0.052 * breath, 0.062);
    stamp(bank, x(1065 + drift * 42), y(690), 820 * dx, 95 * dy, 0.22, 0.08);
    // Warm sunlit pollen and dust motes drifting lazily on the evening breeze.
    bg.save();
    const baseAlpha = bg.globalAlpha;
    bg.fillStyle = night ? "#ffe99e" : "#fff7c8";
    for (let i = 0; i < 14; i++) {
      const p = fract(t * (0.032 + 0.018 * rand(i + 3)) + rand(i + 77));
      const r = rand(i + 21);
      const px = x(1860 - p * 840);
      const py = y(650 + r * 310 + 18 * wave(t * 0.14 + i * 0.4));
      const twinkle = beat(p, 0.05, 0.25, 0.72, 0.98) * (0.45 + 0.55 * wave(t * 0.42 + i));
      const sz = Math.max(1, (0.9 + r * 1.1) * dx * 1.25);
      bg.globalAlpha = baseAlpha * (night ? 0.58 : 0.68) * twinkle;
      bg.fillRect(px, py, sz, sz);
    }
    bg.restore();
  };
}
function spindrift({ x, y, dx, dy, night, bg, stamp }: Weather) {
  const snow = cloudStamp(64, night ? 0xc0e7f7 : 0x96bfd2);
  const loose = cloudStamp(11, night ? 0xe8f9ff : 0x91bed3);
  const shroud = cloudStamp(28, night ? 0x91b8cb : 0x80a5b6);
  // Snow lifts off the left ice wall, central peak and opposite ice lip.
  const cornices = [
    [517, 289, 0.88],
    [978, 464, 0.53],
    [1741, 200, 0.78],
  ];
  const facets = [
    [165, 590],
    [290, 470],
    [395, 650],
    [455, 420],
    [230, 745],
    [1720, 440],
    [1810, 310],
    [1880, 560],
    [1760, 680],
    [1650, 520],
  ];
  return (t: number) => {
    // Rare crystalline glints catching the blue ice walls.
    bg.save();
    const glintBase = bg.globalAlpha;
    bg.strokeStyle = night ? "#e6fbff" : "#ffffff";
    bg.lineWidth = Math.max(0.8, 1.1 * dx);
    for (const [i, [fx, fy]] of facets.entries()) {
      const cycle = fract(t * (0.11 + (i % 3) * 0.035) + rand(i + 303));
      const flash = beat(cycle, 0.72, 0.82, 0.86, 0.96);
      if (flash <= 0.01) continue;
      const px = x(fx),
        py = y(fy);
      const arm = (2.2 + 2.8 * flash) * Math.max(0.7, dx * 1.15);
      bg.globalAlpha = glintBase * flash * (night ? 0.78 : 0.86);
      bg.beginPath();
      bg.moveTo(px - arm, py);
      bg.lineTo(px + arm, py);
      bg.moveTo(px, py - arm);
      bg.lineTo(px, py + arm);
      bg.stroke();
    }
    bg.restore();
    // Denser cold air curls down the inner walls of the cleft.
    for (const [ox, oy, side] of [
      [504, 417, 1],
      [1582, 486, -1],
    ]) {
      for (let i = 0; i < 4; i++) {
        const a = fract(t / 11.6 + i / 4 + side * 0.17);
        const sweep = 43 * wave(a * 0.73 + 0.33);
        stamp(
          i % 2 ? shroud : snow,
          x(ox + side * (180 * a + sweep)),
          y(oy + a * 385),
          dx * (197 + 248 * a),
          dy * (235 + 73 * a),
          0.32 * beat(a, 0, 0.25, 0.58, 1),
          side * 0.66
        );
      }
    }
    for (const [i, [ox, oy, size]] of cornices.entries()) {
      const wind = wave(t * 0.084 - i * 0.082),
        gust = phase(wind, -0.89, 0.85);
      stamp(
        snow,
        x(ox + 12 * size),
        y(oy + 5),
        dx * 122 * size,
        dy * 72 * size,
        0.28 + gust * 0.31,
        -0.27
      );
      for (let j = 0; j < 5; j++) {
        const a = fract(t / 4.7 + j / 5 + i * 0.13);
        const lift = (33 + 48 * gust) * Math.sin(a * Math.PI) - a * 64;
        stamp(
          j % 2 ? snow : loose,
          x(ox + (288 * a - 29) * size),
          y(oy - lift * size),
          (141 + 221 * a) * dx * size,
          (75 + 114 * a) * dy * size,
          (0.16 + 0.34 * gust) * beat(a, 0, 0.16, 0.29, 0.97),
          -0.37 + 0.68 * a
        );
      }
      // A few grains break free only at the peak of a gust.
      if (gust < 0.33) continue;
      bg.save();
      const a = bg.globalAlpha;
      bg.fillStyle = night ? "#d5f7ff" : "#54788a";
      for (let j = 0; j < 19; j++) {
        const p = fract(t * (0.29 + 0.14 * rand(j + 1)) + rand(718 + j)),
          r = rand(j + 29);
        const px = x(ox + size * (195 * p + 26 * r));
        const py = y(
          oy - size * (Math.sin(p * 3.1) * (31 + 68 * r) - p * 61 + 8 * wave(p * 2 + r))
        );
        bg.globalAlpha = a * 0.57 * phase(gust, 0.33, 0.94) * beat(p, 0, 0.17, 0.43, 1);
        bg.fillRect(px, py, 0.58 + r * 0.78, 0.58 + r * 0.78);
      }
      bg.restore();
    }
  };
}

export { weather };
