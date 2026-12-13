// The sky above the type. Height and horizon refer to the same negative as
// the foreground. Preserve each photograph's direction of light, even when
// the phone crop leaves the brightest part outside the frame.
const skyPalette = {
  cottage: {
    top: 0,
    horizon: 509,
    range: [146, 190],
    graphite: ["0e1818", "192e2a", "5a7461"],
    paper: ["f8f7ef", "e5eee2", "aec7b6"],
    key: "#c7e4bf",
    green: "#99e9a1",
    wind: -0.36,
  },
  saxer: {
    top: 0,
    horizon: 491,
    range: [72, 210],
    graphite: ["0e1621", "162c44", "5488af"],
    paper: ["f7f7f1", "deebf3", "83aecb"],
    key: "#cde7fe",
    green: "#93e5c4",
    wind: 0.47,
  },
  steam: {
    top: 0,
    horizon: 367,
    range: [159, 225],
    graphite: ["141a18", "26302a", "97765c"],
    paper: ["fcf7f0", "eee9db", "c0a184"],
    key: "#f6dec0",
    green: "#c0e79a",
    wind: -0.54,
  },
  evening: {
    top: 0,
    horizon: 505,
    range: [134, 247],
    graphite: ["171426", "302238", "d4664a"],
    paper: ["fff4e9", "eedfe4", "ff9662"],
    key: "#ffc99f",
    green: "#cce897",
    wind: 0.22,
  },
  water: {
    top: 0,
    horizon: 456,
    range: [137, 211],
    graphite: ["0c1819", "12282d", "4d8385"],
    paper: ["f2f7f1", "dcede9", "92c1bb"],
    key: "#c3eee8",
    green: "#8ee4cf",
    wind: 0.54,
  },
  cliff: {
    top: 0,
    horizon: 790,
    range: [124, 192],
    graphite: ["11171d", "1d2b37", "507380"],
    paper: ["f6f7f4", "e0ebee", "91aebb"],
    key: "#c9e6ef",
    green: "#94dfc0",
    wind: -0.88,
  },
  sunlight: {
    top: 233,
    horizon: 602,
    range: [103, 243],
    graphite: ["13180f", "252916", "b97f34"],
    paper: ["fff9ec", "f3eccc", "ecad61"],
    key: "#ffdf92",
    green: "#bde98b",
    wind: -0.3,
  },
  glacier: {
    top: 0,
    horizon: 534,
    range: [56, 162],
    graphite: ["0b1421", "10283c", "5488a9"],
    paper: ["f7f9fa", "e1eff8", "8cbfda"],
    key: "#c2eaff",
    green: "#9aebd8",
    wind: 0.83,
  },
};
const airSpace = $("#skylight", root);
const rgbSwatch = (hex) => [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16));

// End the sky softly before any foreground subject, house wire or power line.
// This separate, loose boundary prevents the detailed ridge being stamped twice.
// prettier-ignore
const openAir = {
  cottage: [[0,621],[440,532],[880,516],[1140,463],[1650,412],[2000,435]],
  saxer: [[0,360],[400,453],[651,326],[830,331],[1120,366],[1320,305],[1540,322],[1820,464],[2000,366]],
  steam: [[0,357],[625,349],[863,302],[1102,145],[1230,76],[1500,142],[2000,42]],
  evening: [[0,111],[240,195],[486,296],[620,429],[1120,454],[1680,476],[2000,351]],
  water: [[0,351],[345,432],[1150,462],[1620,393],[2000,468]],
  cliff: [[0,690],[365,683],[1100,746],[1320,525],[1530,365],[1820,49],[2000,42]],
  sunlight:[[0,435],[610,520],[932,467],[1490,559],[2000,612]],
  glacier: [[0,461],[590,530],[719,539],[946,421],[1350,414],[1544,425],[1660,243],[1770,45],[2000,0]]
};

// A single underprint. Use the sky above the chosen shoreline and print it
// progressively more faintly toward the title. All grain is fixed on the sheet.
function* skyImpression(cfg, m, altitude, stock, dark) {
  const scale = modest
    ? Math.min(0.47, 332 / m.W, 247 / altitude)
    : Math.min(0.63, 524 / m.W, 432 / altitude);
  const w = Math.ceil(m.W * scale),
    h = Math.ceil(altitude * scale);
  const { pic } = m;
  const { top, horizon, range } = stock;
  const [ink, mid, glow] = (dark ? stock.graphite : stock.paper).map(rgbSwatch);
  const negative = draw(500, 333);
  negative.imageSmoothingQuality = modest ? "medium" : "high";
  negative.drawImage(pic, 0, 0, 500, 333);
  const sky = negative.getImageData(0, 0, 500, 333).data;
  const [lo, hi] = range;
  const landTop = altitude - m.H;
  const shore = landTop + m.toY(horizon);
  const lowLight = cfg.id === "water" || cfg.id === "cottage" || cfg.id === "cliff";
  const output = new ImageData(w, h);
  const data = output.data;
  const cols = Array.from({ length: w }, (_, i) => {
    const x = (i + 0.5) / w,
      source = m.fromX(m.W * x);
    const upper = Math.min(interp(openAir[cfg.id], source), interp(cfg.ridge, source) - 16);
    return {
      source,
      upper,
      tex: clamp(source * 0.25 - 0.5, 0, 498.99),
      extent: cfg.id === "glacier" ? beat(source, 565, 790, 1440, 1695) : 1,
      // More exposure in the margins. The middle of the page carries text.
      margin: phase(Math.abs(x - 0.5) * m.W, Math.min(305, m.W * 0.32), Math.min(607, m.W * 0.52)),
    };
  });
  // Give small screens as much headroom for the caption as a wide page.
  const tight = phase(m.W, 610, 320);
  const hot = cfg.id === "sunlight",
    dusk = cfg.id === "evening";
  for (let j = 0; j < h; j++) {
    if (!(j % 6)) yield;
    const v = (j + 0.5) / h;
    const py = m.fromY(v * altitude - landTop);
    const at = clamp(py * (333 / 1333) - 0.5, 0, 331.99),
      f = fract(at);
    const begin = phase(py, top, top + (hot ? 254 : Math.min(175, (horizon - top) * 0.68)));
    const body = phase(v, 0.19, 0.88);
    const fromPrint = shore / altitude - v;
    const near = phase(v, 0.43, 0.83);
    // On a short screen the links can be much nearer the horizon.
    // Open the exposure below the last line of type, not at a fixed vh.
    const falloff = clamp((altitude - m.caption) * 0.44, 62, 162);
    const clear = phase(v * altitude - m.caption, -0.2 * falloff, falloff);
    const exposure = (1 - tight * 0.18 * (1 - clear)) * (0.36 + 0.64 * clear);
    for (let i = 0; i < w; i++) {
      const { source, upper, tex, margin, extent } = cols[i];
      const k = (j * w + i) * 4;
      const x = tex | 0;
      const n = ((at | 0) * 500 + x) * 4;
      const u = tex - x;
      const r = mix(mix(sky[n], sky[n + 4], u), mix(sky[n + 2000], sky[n + 2004], u), f);
      const gr = mix(mix(sky[n + 1], sky[n + 5], u), mix(sky[n + 2001], sky[n + 2005], u), f);
      const b = mix(mix(sky[n + 2], sky[n + 6], u), mix(sky[n + 2002], sky[n + 2006], u), f);
      const l = 0.23 * r + 0.64 * gr + 0.13 * b;
      const blend = extent * begin * phase(upper - py, 0, 114);
      const lamp = mix(0.5, clamp((l - lo) / (hi - lo)), blend);
      let detail = lamp - 0.5;
      let air = phase(v, 0.37, 0.82) * (0.63 + 0.27 * margin) + 0.12 * margin;
      let base = 0.12 + body * 0.78 + margin * 0.085;
      let fog = phase(fromPrint, 0.38, 0.01) * 0.35 + margin * near * 0.12;
      if (dusk) {
        const fire = mix(0.71, phase(r - b, 6, 96), blend);
        const breakInCloud = beat(source, 386, 1020, 1710, 2100);
        const sunset = phase(v, 0.41, 0.88) * breakInCloud;
        fog *= 0.44;
        fog += sunset * (0.58 * fire + 0.58 * lamp);
        air *= 0.87;
        detail += 0.13 * fire * blend;
      } else if (hot) {
        const sun = phase(source, 715, 1730);
        fog *= 0.4;
        fog += sun * phase(v, 0.32, 0.82) * (0.22 + 0.55 * lamp + 0.23 * phase(py, 318, 617));
        air *= 0.68;
      } else if (cfg.id === "saxer") {
        base += 0.04;
        fog += 0.23 * phase(v, 0.51, 0.79);
        detail += 0.17 * phase(l, 150, 230) * blend;
      } else if (cfg.id === "cliff") {
        fog += phase(source, 1390, 135) * near * 0.28;
      } else if (cfg.id === "steam") {
        fog += phase(source, 1340, 220) * near * 0.27;
        detail *= 0.68;
      } else if (cfg.id === "glacier") {
        air *= 1.28;
        fog *= 0.87;
        fog += 0.14 * near * beat(source, 515, 800, 1230, 1670);
      } else if (cfg.id === "cottage") {
        fog += 0.16 * near * phase(source, 1620, 101);
      } else if (cfg.id === "water") {
        fog += 0.14 * near * beat(source, -120, 310, 1050, 1820);
      }
      // Reserve the deepest shade for the text. Let the horizon borrow
      // colour from the photographed sky, especially at dusk.
      const bloom = phase(v, 0.57, 0.855);
      const lit = clamp((fog + detail * air) * exposure * (0.66 + 0.48 * bloom), 0, 1.14);
      const tint = blend * (dark ? 0.29 : 0.22) * near * exposure;
      const silver = lowLight ? 10 * phase(fromPrint, 0.24, 0.02) * blend * lamp * exposure : 0;
      const cloud = detail * air * exposure * (dark ? 24 : 30);
      const dither = grain[(i & 3) + 4 * (j & 3)] * 1.6;
      for (let c = 0; c < 3; c++) {
        const channel = c === 0 ? r : c === 1 ? gr : b;
        data[k + c] =
          mix(mix(ink[c], mid[c], base), glow[c], lit) +
          (channel - l) * tint +
          silver +
          cloud +
          dither;
      }
      data[k + 3] = 255;
    }
  }
  return output;
}

let lastSky = "";
function placeSky(cfg, plate) {
  const dark = nightInk();
  const stock = skyPalette[cfg.id],
    height = plate.altitude;
  const id = [cfg.id, dark, plate.W, plate.H, plate.sy, plate.sh, height].join("-");
  if (id === lastSky || height <= 0) return;
  const changed = root.dataset.place !== cfg.id;
  lastSky = id;
  root.dataset.place = cfg.id;
  root.style.setProperty("--scene-green", stock.green);
  root.style.setProperty("--scene-key", stock.key);
  airSpace.dataset.ink = dark ? "dark" : "light";
  stampName(plate);
  const sky = draw(plate.air.width, plate.air.height);
  sky.putImageData(plate.air, 0, 0);
  const next = sky.canvas;
  let prev = airSpace.lastElementChild;
  if (!prev || !changed || !motionOK() || !isUp()) {
    airSpace.replaceChildren(next);
    return;
  }
  // An interrupted turn starts at the light currently on screen. Flatten the
  // two exposures once so even a long swipe never leaves a third layer behind.
  if (prev.previousElementSibling) {
    const { width, height } = prev;
    const mixed = draw(width, height);
    mixed.drawImage(prev.previousElementSibling, 0, 0, width, height);
    mixed.globalAlpha = Number(getComputedStyle(prev).opacity);
    mixed.drawImage(prev, 0, 0);
    prev.getAnimations().forEach((a) => a.cancel());
    prev = mixed.canvas;
  }
  airSpace.replaceChildren(prev, next);
  const fade = next.animate([{ opacity: 0 }, { opacity: 1 }], {
    duration: 505,
    easing: "cubic-bezier(.36,.04,.22,1)",
    fill: "backwards",
  });
  const finish = () => prev.remove();
  fade.finished.then(finish, finish);
}

// Cut a second green out of the existing six letters. Use the same edge
// the walker stands on, including the phone crop, with no change to the mark.
function stampName(m) {
  if (viewfinder) return;
  const name = sign.firstElementChild.lastElementChild;
  let shade = $(".nameShade", name);
  if (!shade) {
    const svg = (tag) => document.createElementNS(name.namespaceURI, tag);
    const defs = svg("defs"),
      mask = svg("clipPath");
    mask.id = "lowerName";
    mask.setAttribute("clip-rule", "evenodd");
    $$("path", name).forEach((glyph, i) => {
      glyph.id = "lowerGlyph" + i;
      const shape = svg("use");
      shape.setAttribute("href", "#" + glyph.id);
      mask.append(shape);
    });
    defs.append(mask);
    shade = svg("polygon");
    shade.classList.add("nameShade");
    shade.setAttribute("clip-path", "url(#lowerName)");
    name.append(defs, shade);
  }
  let points = "0,237";
  for (let i = 0; i <= 150; i++) {
    const height = m.edge[Math.round((i / 150) * (m.W - 1))] / m.H;
    points += " " + round((499 * i) / 150) + "," + round(147 + 73 * height);
  }
  shade.setAttribute("points", points + " 499,237");
}

// The same gust that lifts the snow or throws spray up the cliff
// should reach a person on the edge. The figure's axes flip when he turns.
function crosswind(t, x) {
  const id = places[pick].id;
  let gust;
  if (id === "glacier")
    gust = phase(wave(t * 0.084 - Math.round((2 * x) / W) * 0.082), -0.89, 0.85);
  else if (id === "cliff") gust = beat(fract(t / 5.4 + 0.15), 0.02, 0.28, 0.435, 0.916);
  else if (id === "water") gust = 0.5 + 0.5 * wave(t * 0.315);
  else if (id === "steam") gust = 0.5 + 0.5 * wave(t * 0.12);
  else gust = 0.5 + 0.5 * wave(0.39 * t - x / 430);
  return skyPalette[id].wind * direction * (0.23 + 0.72 * gust + 0.1 * wave(1.6 * t - x / 280));
}
