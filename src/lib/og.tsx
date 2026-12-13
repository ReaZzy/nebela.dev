import satori from "satori";
import sharp from "sharp";
import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";

export interface ShareCard {
  title: string;
  description: string;
  label: string;
  character: "daypack" | "camera" | "code";
}

// These assets are only read during static generation. The landscape and the title
// share the same colors and drawing as the site, even on clients without web fonts.
const sources = [
  "src/assets/geist-pixel.woff",
  "src/assets/geist-500.ttf",
  "src/assets/GeistMono-Regular.ttf",
  "public/scenes/cottage-wide.webp",
];
const characterFile = (name: ShareCard["character"]) => `src/assets/characters/${name}.svg`;

// Files read through Node are outside Astro's module graph. Include their bytes
// in the key without decoding or compositing any images on a cache hit.
export async function cardDigest(cards: ShareCard[]) {
  const files = [...sources, ...new Set(cards.map((card) => characterFile(card.character)))];
  const hash = createHash("sha256");
  for (const data of await Promise.all(files.map((file) => readFile(file)))) hash.update(data);
  return hash.digest("hex");
}

async function assets() {
  const [pixel, geist, mono, background] = await Promise.all(sources.map((file) => readFile(file)));
  const mask = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="360"><defs><linearGradient id="fade" x2="0" y2="1"><stop offset=".18" stop-opacity="0"/><stop offset=".52" stop-opacity="1"/></linearGradient></defs><rect width="1200" height="360" fill="url(#fade)"/></svg>`
  );
  const scene = await sharp(background)
    .resize(1200, 360)
    .ensureAlpha()
    .composite([{ input: mask, blend: "dest-in" }])
    .png()
    .toBuffer();
  return { pixel, geist, mono, scene };
}
let cached: ReturnType<typeof assets> | undefined;
export async function generateOgImage({ title, description, label, character }: ShareCard) {
  const { pixel, geist, mono, scene } = await (cached ??= assets());
  const ink = "#18211c";
  const green = "#005a34";
  const paper = "#fafaf4";
  const width = 1200;
  const gutter = 76;
  const headingSize = title.length > 48 ? 64 : title.length > 28 ? 74 : 88;
  const svg = await satori(
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height: "100%",
        backgroundColor: paper,
        color: ink,
        fontFamily: "Geist",
        padding: `56px ${gutter}px`,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          // Satori otherwise stretches this row to the full canvas inside the padding.
          width: width - 2 * gutter,
          fontFamily: "Mono",
          fontSize: 23,
          color: green,
          marginBottom: 36,
        }}
      >
        <span>nebela.dev</span>
        <span>{label}</span>
      </div>
      <div
        style={{
          fontFamily: "Pixel",
          display: "flex",
          fontSize: headingSize,
          letterSpacing: "-0.052em",
          lineHeight: 1.04,
          maxWidth: 1010,
        }}
      >
        {title}
      </div>
      <div
        style={{
          display: "flex",
          marginTop: 20,
          fontSize: 27,
          letterSpacing: "-0.018em",
          lineHeight: 1.38,
          color: "#43534a",
          maxWidth: 880,
        }}
      >
        {description}
      </div>
    </div>,
    {
      width,
      height: 630,
      fonts: [
        { name: "Geist", data: geist, weight: 400 },
        { name: "Pixel", data: pixel, weight: 400 },
        { name: "Mono", data: mono, weight: 400 },
      ],
    }
  );
  const figure = await sharp(characterFile(character), { density: 192 })
    .resize(135)
    .png()
    .toBuffer();
  return sharp(Buffer.from(svg))
    .composite([
      { input: scene, left: 0, top: 270 },
      { input: figure, left: 72, top: character === "code" ? 381 : 375 },
    ])
    .png({ palette: true, colours: 256 })
    .toBuffer();
}
