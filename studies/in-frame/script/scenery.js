// All locations refer to the same 2000 x 1333 negative as places.mjs.
// Tie moving ink to the photographed features, even when the crop changes.
let environment,
  weatherFrame = 0;
// Paint the photograph first. The weather can develop during the opening
// and the ridge change, without delaying a footstep or a page transition.
function prepareWeather(id, plate) {
  cancelAnimationFrame(weatherFrame);
  weatherFrame = 0;
  if (environment?.plate === plate) return;
  const job = weatherLayers(id, plate);
  function step() {
    weatherFrame = 0;
    if (!isUp() || map !== plate || places[pick].id !== id) return;
    const layers = runRows(job, handoff ? 1.8 : 3.2);
    if (!layers) {
      weatherFrame = requestAnimationFrame(step);
      return;
    }
    environment = { plate, ...layers, start: time };
    if (isPaused) drawFrame(0);
  }
  weatherFrame = requestAnimationFrame(step);
}
function* weatherLayers(id, plate) {
  const { toX: x, toY: y } = plate;
  const dx = (x(2000) - x(0)) / 2000,
    dy = (y(1333) - y(0)) / 1333;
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
  const night = nightInk();
  if (id === "cottage" && !chimneyCloud) chimneyCloud = yield* cloudStamp(15, 0xacc4b9);
  const mask = yield* weatherMask(plate);
  const scene = { x, y, dx, dy, night, plate };
  const paint = yield* make(scene);
  const light = yield* reflectedLight(scene, id);
  return { paint, mask, light };
}
function animatePlace() {
  if (handoff) {
    const alpha = 1 - phase(handoff.elapsed, 0, 0.32);
    if (alpha > 0) {
      bg.save();
      bg.globalAlpha = alpha;
      bg.drawImage(handoff.air, 0, H - handoff.air.height);
      bg.restore();
    }
    if (environment?.plate === map) environment.start = time;
    return;
  }
  if (environment?.plate !== map) return;
  bg.save();
  bg.globalAlpha = isPaused ? 1 : phase(time - environment.start, 0, 0.38);
  environment.light?.(time);
  environment.paint(time);

  // The weather is the first pass on the cleared canvas. Feather it to the
  // same margins as the ink before drawing the figure and its interactions.
  bg.globalAlpha = 1;
  bg.globalCompositeOperation = "destination-in";
  bg.drawImage(environment.mask, 0, 0, W, H);
  bg.restore();
}

function* weatherMask(plate) {
  const { W, H } = plate;
  const w = Math.ceil(W / 4),
    h = Math.ceil(H / 4),
    g = draw(w, h);
  const mask = g.createImageData(w, h);
  const falloff = Math.min(42, W * 0.06);
  const top = Math.max(0, plate.toY(0));
  for (let j = 0; j < h; j++) {
    if (!(j % 8)) yield;
    const py = ((j + 0.5) * H) / h;
    for (let i = 0; i < w; i++) {
      const px = ((i + 0.5) * W) / w;
      const edge = phase(Math.min(px, W - px), 5, falloff) * phase(py, top, top + falloff);
      mask.data[(j * w + i) * 4 + 3] = 255 * edge * plate.strength(px, py);
    }
  }
  g.putImageData(mask, 0, 0);
  return g.canvas;
}

// Soft, irregular ink stamps. Their texture is fixed in the stamp's own
// coordinates so the edges don't sparkle as the air moves.
const cloudTextures = new Map();
function* cloudStamp(seed, color) {
  const key = seed * 0x1000000 + color;
  if (cloudTextures.has(key)) return cloudTextures.get(key);
  const w = 168,
    h = 98,
    g = draw(w, h);
  const texture = g.createImageData(w, h),
    data = texture.data;
  const noise = Float32Array.from({ length: 4096 }, (_, i) => rand(seed * 912 + i));
  function sample(x, y) {
    const i = Math.floor(x),
      j = Math.floor(y) * 64,
      a = smooth(fract(x)),
      b = smooth(fract(y));
    return mix(
      mix(noise[i + j], noise[i + j + 1], a),
      mix(noise[i + j + 64], noise[i + j + 65], a),
      b
    );
  }
  for (let j = 0; j < h; j++) {
    if (!(j % 8)) yield;
    for (let i = 0; i < w; i++) {
      const u = i / w,
        v = j / h,
        p = 4 * (j * w + i);
      const n =
        sample(2 + u * 5, v * 3) * 0.51 +
        sample(3 + u * 11, 7 + v * 7) * 0.29 +
        sample(u * 25, v * 15) * 0.14 +
        sample(u * 57, v * 34) * 0.06;
      const r = (2 * u - 1) ** 2 + (2 * v - 1) ** 2;
      const density = phase(n - 0.4 * r, 0.18, 0.72) * phase(r, 1, 0.42);
      data[p] = color >> 16;
      data[p + 1] = (color >> 8) & 255;
      data[p + 2] = color & 255;
      data[p + 3] = 255 * density * (0.94 + 0.12 * grain[(i & 3) + 4 * (j & 3)]);
    }
  }
  g.putImageData(texture, 0, 0);
  cloudTextures.set(key, g.canvas);
  return g.canvas;
}

function stamp(image, x, y, w, h, opacity, angle = 0) {
  if (opacity <= 0.002 || x + w < 0 || x - w > W || y + h < -ctxTop || y - h > H) return;
  bg.save();
  bg.globalAlpha *= opacity;
  bg.translate(x, y);
  if (angle) bg.rotate(angle);
  bg.drawImage(image, -w * 0.5, -h * 0.5, w, h);
  bg.restore();
}
function glow(x, y, w, h, color, amount) {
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

// Points on the original negative that catch the same break in the clouds.
// [centre, radii, phase] describes where the light reaches the surface. The
// stone, grass and ice are printed once. Only their reflected light changes.
const lightCues = {
  cottage: {
    tint: 0xffdc92,
    seconds: 15,
    strength: 0.26,
    patches: [
      [1634, 777, 354, 105, 0],
      [1030, 823, 480, 118, 0.13],
      [456, 864, 392, 146, 0.24],
    ],
  },
  saxer: {
    tint: 0xffe6ae,
    seconds: 18,
    strength: 0.41,
    patches: [
      [429, 581, 177, 294, 0],
      [854, 503, 230, 221, 0.09],
      [1308, 438, 158, 198, 0.2],
      [1584, 581, 213, 263, 0.26],
    ],
  },
  evening: {
    tint: 0xffbd76,
    seconds: 16,
    strength: 0.43,
    patches: [
      [1585, 548, 301, 91, 0],
      [1157, 530, 362, 97, 0.086],
      [798, 496, 207, 146, 0.17],
      [422, 385, 212, 182, 0.24],
    ],
  },
  sunlight: {
    tint: 0xffdf83,
    seconds: 13,
    strength: 0.42,
    patches: [
      [1433, 723, 321, 183, 0],
      [964, 698, 403, 217, 0.16],
      [492, 647, 342, 153, 0.28],
    ],
  },
  glacier: {
    tint: 0x9af8ff,
    seconds: 12,
    strength: 0.36,
    patches: [
      [340, 566, 173, 305, 0],
      [514, 847, 240, 278, 0.09],
      [1427, 752, 213, 308, 0.19],
      [1680, 459, 202, 289, 0.28],
    ],
  },
};
function* reflectedLight({ plate, x, y, dx, dy, night }, id) {
  const cue = lightCues[id];
  if (!cue) return;
  const exposures = [];
  for (const [cx, cy, rx, ry, offset] of cue.patches) {
    const l = Math.max(0, x(cx - rx)),
      top = Math.max(0, y(cy - ry));
    const width = Math.min(plate.W, x(cx + rx)) - l,
      height = Math.min(plate.H, y(cy + ry)) - top;
    if (width < 3 || height < 3) continue;
    const w = Math.min(245, Math.ceil(width)),
      h = Math.min(174, Math.ceil(height));
    const mask = draw(w, h);
    // Downsample the finished ink, including its original transparency. A
    // shaft of light can never illuminate empty sky or spill off a cliff.
    const sx = plate.print.width / plate.W,
      sy = plate.print.height / plate.H;
    mask.drawImage(plate.print, l * sx, top * sy, width * sx, height * sy, 0, 0, w, h);
    const pixels = mask.getImageData(0, 0, w, h),
      data = pixels.data;
    const across = Float32Array.from(
      { length: w },
      (_, i) => ((l + ((i + 0.5) * width) / w - x(cx)) / (rx * dx)) ** 2
    );
    for (let j = 0; j < h; j++) {
      if (!(j % 24)) yield;
      const v = ((top + ((j + 0.5) * height) / h - y(cy)) / (ry * dy)) ** 2;
      for (let i = 0; i < w; i++) {
        const k = (j * w + i) * 4;
        if (!data[k + 3]) continue;
        const level = data[k] * 0.22 + data[k + 1] * 0.65 + data[k + 2] * 0.13;
        const ink = phase(across[i] + v, 1, 0.04) * phase(level, id === "sunlight" ? 40 : 67, 184);
        data[k + 3] *= ink;
        data[k] = cue.tint >> 16;
        data[k + 1] = (cue.tint >> 8) & 255;
        data[k + 2] = cue.tint & 255;
      }
    }
    mask.putImageData(pixels, 0, 0);
    exposures.push({ mask: mask.canvas, l, top, width, height, offset });
  }
  return (t) => {
    const alpha = bg.globalAlpha;
    const seconds = t / cue.seconds + 0.35;
    for (const { mask, l, top, width, height, offset } of exposures) {
      const amount = beat(fract(seconds - offset), 0, 0.28, 0.42, 0.9);
      if (amount < 0.01) continue;
      bg.globalAlpha = alpha * amount * cue.strength * (night ? 1 : 0.91);
      bg.drawImage(mask, l, top, width, height);
    }
    bg.globalAlpha = alpha;
  };
}

// Find the highlights once on the selected negative. Only the strength
// of light on a grass tip or wave crest changes. No moving image patches.
function* surfaceLight({ x, y, dx, dy, night, plate }, mode) {
  const sea = mode === "cliff",
    water = sea || mode === "water",
    sunset = mode === "sunlight";
  const x0 = plate.left,
    y0 = Math.max(0, y(sea ? 822 : water ? 532 : sunset ? 640 : 670));
  const width = Math.min(plate.right, x(sea ? 1070 : 2000)) - x0;
  const height = Math.min(plate.H, y(sunset ? 1040 : 1333)) - y0;
  if (width < 8 || height < 8) return () => {};

  const w = Math.min(1500, Math.round(width)),
    h = Math.min(400, Math.round(height));
  const g = draw(w, h);
  const sx = plate.pic.naturalWidth / (2000 * dx),
    sy = plate.pic.naturalHeight / (1333 * dy);
  const source = [(x0 - x(0)) * sx, (y0 - y(0)) * sy, width * sx, height * sy];
  let surface;
  if (plate.matte?.naturalWidth) {
    g.drawImage(plate.matte, ...source, 0, 0, w, h);
    surface = g.getImageData(0, 0, w, h).data;
  }
  yield;
  g.drawImage(plate.pic, ...source, 0, 0, w, h);
  const photo = g.getImageData(0, 0, w, h).data;
  const ink = g.createImageData(w, h);
  let taps = new Float32Array(w * h * 5);
  let count = 0;
  // Phase lookup keeps both the initial sample and the live shimmer cheap.
  const sine = Float32Array.from({ length: 1024 }, (_, i) => wave(i / 1024));
  const index = (value) => Math.round(value * 1024);
  const sin = (phase) => sine[index(phase) & 1023];
  const tint = water ? (night ? 0xc3f0ef : 0xe7fff9) : night ? 0xffdf8d : 0xffefbc;
  const column = Float32Array.from({ length: w }, (_, i) =>
    plate.fromX(x0 + ((i + 0.5) * width) / w)
  );
  const row = Float32Array.from({ length: h }, (_, j) =>
    plate.fromY(y0 + ((j + 0.5) * height) / h)
  );
  function openWater(u, v) {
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
    if (!(j % 8)) yield;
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
      ink.data[k - 1] = tint >> 16;
      ink.data[k] = (tint >> 8) & 255;
      ink.data[k + 1] = tint & 255;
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
      taps[count++] = power * (water ? 197 : sunset ? 185 : 152);
      taps[count++] = index(a);
      taps[count++] = index(b);
      taps[count++] = index(c);
    }
  }

  // Light only lands on a fraction of the print. Keep those samples.
  if (count < taps.length * 0.6) taps = taps.slice(0, count);
  // A low swell carries finer capillary waves. Their crests are closer
  // near the horizon. A much broader, slower gust rolls over grass.
  const speed = sea ? 0.47 : water ? 0.315 : sunset ? 0.2 : 0.23;
  let previous = -1;
  return (t) => {
    const frame = Math.floor(t * (modest ? 20 : 30));
    if (frame !== previous) {
      previous = frame;
      const a = index(t * speed),
        b = index(t * speed * 0.74),
        c = index(t * speed * 1.48);
      for (let i = 0; i < count; i += 5) {
        const level =
          sine[(a - taps[i + 2]) & 1023] +
          0.71 * sine[(b - taps[i + 3]) & 1023] +
          0.38 * sine[(c - taps[i + 4]) & 1023];
        ink.data[taps[i]] = taps[i + 1] * phase(level, -0.38, 1.99);
      }
      g.putImageData(ink, 0, 0);
    }
    bg.drawImage(g.canvas, x0, y0, width, height);
  };
}

function* fieldWind(s) {
  const { x, y, dx, dy, night } = s;
  const wind = yield* surfaceLight(s, "cottage");
  return (t) => {
    wind(t);
    // Warm lamps, split by the mullions and recessed below the eaves.
    const shade = beat(fract(t / 19 + 0.32), 0.48, 0.53, 0.59, 0.66);
    // A soft spill on the grass below the two lit windows.
    if (night) glow(x(1223), y(704), dx * 102, dy * 21, "#ffd181", 0.18 - 0.08 * shade);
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
      glow(xx, yy, w * 2.7, h * 1.94, "#ffb953", light * (night ? 0.61 : 0.3));
      bg.save();
      bg.globalAlpha *= light * (night ? 0.91 : 0.71);
      bg.fillStyle = night ? "#ffd081" : "#df873a";
      bg.fillRect(xx - w * 0.5, yy - h * 0.5, w * 0.419, h);
      bg.fillRect(xx + w * 0.07, yy - h * 0.5, w * 0.43, h * 0.96);
      bg.restore();
    }
  };
}

// Cloud wells up in the notches, then thins across the face of the towers.
// The western rock face catches a second, lower layer in front of it.
function* passes({ x, y, dx, dy, night }) {
  const rim = yield* cloudStamp(3, night ? 0xc6deec : 0xe9f3f5);
  const cloud = yield* cloudStamp(17, night ? 0x95b8cc : 0x88a8b2);
  const notches = [
    [392, 566, 325, 195],
    [986, 492, 185, 158],
    [1117, 516, 228, 165],
    [1742, 572, 343, 236],
  ];
  return (t) => {
    for (const [i, [ox, oy, w, h]] of notches.entries()) {
      const wind = wave(t * 0.038 + i * 0.29);
      stamp(
        cloud,
        x(ox + w * 0.11 * wind),
        y(oy + 22 * wind),
        w * dx,
        h * dy,
        0.37 + 0.112 * wind,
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
          0.49 * beat(a, 0, 0.24, 0.53, 1),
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
  };
}

// Five vents, each with a different period and crosswind. A puff leaves the
// vent narrow, rolls back on itself, then spreads as it clears the tree line.
function* fumaroles(s) {
  const { x, y, dx, dy, night } = s;
  const mist = [
    yield* cloudStamp(8, 0xffefd8),
    yield* cloudStamp(18, 0xf1dfc8),
    yield* cloudStamp(55, 0xdedbcf),
    yield* cloudStamp(31, night ? 0x2d3f40 : 0x566967),
  ];
  const vents = [
    [190, 689, 260, 293, 7.8],
    [543, 620, 165, 362, 5.6],
    [810, 656, 250, 302, 7.2],
    [1008, 564, 160, 368, 6.1],
    [1282, 781, 435, 387, 8.5],
  ];
  return (t) => {
    for (const [i, [ox, oy, width, rise, duration]] of vents.entries()) {
      // The dense, shaded base rolls away under the translucent steam.
      const breath = wave(t / duration + i * 0.28);
      stamp(
        mist[3],
        x(ox + breath * width * 0.1),
        y(oy + rise * 0.04),
        width * dx * 1.43,
        rise * dy * 0.46,
        0.31 + 0.12 * breath,
        -0.18
      );
      for (let j = 0; j < 6; j++) {
        const n = t / duration + j / 6 + i * 0.282,
          age = fract(n),
          seed = rand(Math.floor(n) * 112 + i + j * 42);
        const drift =
          age * (27 * wave(t * 0.12 + i + age * 0.88) - 92 * age) + width * 0.28 * (seed - 0.5);
        const spread = 0.43 + 1.66 * age;
        const alpha = beat(age, 0, 0.19, 0.49, 1) * (night ? 0.57 : 0.69);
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
  };
}

function* afterglow({ x, y, dx, dy, night }) {
  const gold = yield* cloudStamp(14, 0xffb073);
  const blue = yield* cloudStamp(12, night ? 0xa999c2 : 0x998ba8);
  const rose = yield* cloudStamp(77, 0xffbd99);
  return (t) => {
    // The light wells in the saddle between two dark slopes. The higher
    // cirrus moves across it faster than the blue haze in the valley.
    const z = wave(t * 0.034),
      light = wave(t * 0.064 + 0.12);
    glow(x(1433), y(498), 273 * dx, 100 * dy, "#ff9251", 0.216 + 0.087 * light);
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

function* lake(s) {
  const { dx, dy, x, y, night } = s;
  const reflections = yield* surfaceLight(s, "water");
  const haze = yield* cloudStamp(31, night ? 0xb5dfd9 : 0x84a8ab);
  const veil = yield* cloudStamp(25, night ? 0xd1eee1 : 0xe6eee4);
  return (t) => {
    reflections(t);
    // Cold air clings to the far shoreline. A fresh gust lifts its leading
    // edge while fine reflections travel over the open water below.
    const breeze = wave(t * 0.315);
    // Reflected sky between waves, below the swans. Nothing is displaced.
    for (let i = 0; i < 3; i++) {
      const a = fract(t / 5.5 + i / 3);
      stamp(
        veil,
        x(1254 + 75 * a),
        y(928 + 62 * a),
        dx * (192 + 161 * a),
        dy * (23 + 11 * a),
        beat(a, 0, 0.2, 0.39, 1) * 0.39,
        -0.026
      );
    }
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

function* breakers(s) {
  const { x, y, dx, dy, night } = s;
  const light = yield* surfaceLight(s, "cliff");
  const foam = yield* cloudStamp(1, 0xe2f6ec);
  const spray = yield* cloudStamp(21, night ? 0xc0e5e9 : 0xd4e6e9);
  const mist = yield* cloudStamp(3, night ? 0x97bcc7 : 0x8da3aa);
  const rocks = [
    [1037, 891, 5.4, 0.15, 1],
    [984, 987, 5.4, 0, 0.83],
    [737, 928, 4.7, 0.75, 0.49],
  ];
  return (t) => {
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
    for (const [ox, oy, period, delay, size] of rocks) {
      // A sharp impact, then a slower return of foam around each rock.
      const p = fract(t / period + delay);
      const h = p < 0.39 ? out(p / 0.39) : 1 - smooth((p - 0.39) / 0.61);
      const drift = phase(p, 0.23, 0.87);
      const wash = phase(p, 0.23, 0.93);
      stamp(
        foam,
        x(ox - size * (44 + 115 * wash)),
        y(oy + 18 + 23 * wash),
        dx * size * (80 + 239 * wash),
        dy * size * (22 - 10 * wash),
        beat(p, 0.23, 0.48, 0.6, 0.96) * 0.7,
        0.022
      );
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
    }
  };
}

function* grazingLight(s) {
  const { x, y, dx, dy } = s;
  const wind = yield* surfaceLight(s, "sunlight");
  const bank = yield* cloudStamp(109, 0xffcf80);
  const veil = yield* cloudStamp(37, s.night ? 0x594c52 : 0xbf956f);
  return (t) => {
    wind(t);
    const breath = wave(t * 0.051),
      drift = wave(t * 0.025);
    // The glow stays on the same notch, just below the western cloud.
    const xx = x(1606),
      yy = y(616);
    glow(xx, yy, dx * 345, dy * 142, "#ffb84f", 0.33 + breath * 0.076);
    glow(xx, yy, dx * 116, dy * 51, "#fff4b1", 0.45 + breath * 0.095);
    stamp(bank, x(1510 + drift * 106), y(528), 870 * dx, 102 * dy, 0.28, 0.06);
    stamp(veil, x(1351 + drift * 104), y(478), 720 * dx, 89 * dy, 0.25 + 0.052 * breath, 0.062);
    stamp(bank, x(1065 + drift * 42), y(690), 820 * dx, 95 * dy, 0.22, 0.08);
  };
}
function* spindrift({ x, y, dx, dy, night }) {
  const snow = yield* cloudStamp(64, night ? 0xc0e7f7 : 0x96bfd2);
  const loose = yield* cloudStamp(11, night ? 0xe8f9ff : 0x91bed3);
  const shroud = yield* cloudStamp(28, night ? 0x91b8cb : 0x80a5b6);
  // Snow lifts off the left ice wall, central peak and opposite ice lip.
  const cornices = [
    [517, 289, 0.88],
    [978, 464, 0.53],
    [1741, 200, 0.78],
  ];
  return (t) => {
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
