import { mix, smooth, phase, beat, fract, wave } from "./math.ts";

// Each negative has two inks. The first describes relief, the second is
// reserved for its subject.
function inkScale(colors: string) {
  const values = colors.split(" ").map((c) => parseInt(c, 16));
  const table = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const p = (i / 255) * (values.length - 2),
      j = Math.floor(p);
    for (let k = 0; k < 3; k++) {
      const s = 16 - k * 8;
      table[3 * i + k] = mix((values[j] >> s) & 255, (values[j + 1] >> s) & 255, p - j);
    }
  }
  return { table, glint: values.at(-1)! };
}

const rawPalette = {
  cottage: [
    "0e1618 1a2b2c 405653 708684 b9ccbf e8ffdf",
    "0b1c16 173c25 486c34 959654 dcc785 ffeccb",
  ],
  saxer: ["091620 1a304a 446387 839ca9 e0d7b9 fff4de", "081a19 15432e 4b7638 8bad40 d3dc76 fff9bd"],
  steam: ["0a1414 142c25 334837 58724f 9da773 d5dfb2", "181e22 393e40 716e65 b09c8b ead3b7 fff7e9"],
  evening: [
    "10141e 222940 4d5372 8188a3 b3bbcd f9dda9",
    "282238 5d475f 915d6d d08167 ffc680 fff1c5",
  ],
  water: ["07151b 0b2a34 29535c 609899 bdd8cf e7f6e1", "0c171c 263a42 465b64 6f858e abbec0 e7f1e7"],
  cliff: ["0c1116 1b262d 33444a 616c66 a0ad99 f6e5bb", "0a1626 11364a 296175 6192a0 afd5d5 ecf9ff"],
  sunlight: [
    "0e1a1b 182f26 405938 81894c b9b96a edf5af",
    "141b16 384928 8a642c e19b44 ffd779 fff7c4",
  ],
  glacier: [
    "0d141e 212936 484457 897784 bca995 f7eddb",
    "0d1d2b 123950 336d87 78adc0 c4e0e1 eaffff",
  ],
};

const palette = Object.fromEntries(
  Object.entries(rawPalette).map(([id, ramps]) => [id, ramps.map(inkScale)])
);

function plateWeight(
  id: string,
  red: number,
  green: number,
  blue: number,
  l: number,
  x: number,
  y: number
) {
  switch (id) {
    case "cottage":
      return smooth((green - blue - 4) / 24);
    case "saxer":
      return smooth((green - blue - 9) / 29);
    case "steam":
      return smooth((l - 27) / 67 + (red - green - 2) * 0.018);
    case "evening":
      return smooth((l - 118) / 75) * smooth((red - blue + 24) / 54);
    case "water":
      return 1 - phase(y, 508, 565);
    case "cliff":
      return (
        (0.69 + 0.31 * phase(y, 799, 871)) * (1 - phase(x, 1025, 1120)) +
        phase(x, 1120, 1420) * phase(y, 1050, 1160)
      );
    case "sunlight":
      return smooth((red - green + 4) / 34);
    case "glacier":
      return smooth((l - 94) / 63 + (blue - red) * 0.013);
  }
  return 0;
}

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

function crosswind(
  t: number,
  x: number,
  id: keyof typeof skyPalette,
  W: number,
  direction: number
) {
  let gust;
  if (id === "glacier")
    gust = phase(wave(t * 0.084 - Math.round((2 * x) / W) * 0.082), -0.89, 0.85);
  else if (id === "cliff") gust = beat(fract(t / 5.4 + 0.15), 0.02, 0.28, 0.435, 0.916);
  else if (id === "water") gust = 0.5 + 0.5 * wave(t * 0.315);
  else if (id === "steam") gust = 0.5 + 0.5 * wave(t * 0.12);
  else gust = 0.5 + 0.5 * wave(0.39 * t - x / 430);
  return skyPalette[id].wind * direction * (0.23 + 0.72 * gust + 0.1 * wave(1.6 * t - x / 280));
}

export { palette, plateWeight, skyPalette, crosswind };
