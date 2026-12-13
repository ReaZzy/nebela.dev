import { readFileSync } from "node:fs";
import type { APIRoute } from "astro";

// A single cacheable, parser-blocking resource. Binary FontFace sources are
// decoded synchronously, so even the first line wrap uses the actual glyphs.
const faces = [
  ["Geist", "geist", "100 900"],
  ["Mono", "geist-mono", "100 900"],
  ["Geist Pixel", "GeistPixelVF", "400"],
];

export const GET: APIRoute = () => {
  const fonts = faces.map(([family, file, weight]) => [
    family,
    weight,
    readFileSync(`public/fonts/${file}.woff2`, "base64"),
  ]);
  return new Response(
    `if (window.FontFace && document.fonts) {
    for (const [family, weight, encoded] of ${JSON.stringify(fonts)}) {
      const bytes = Uint8Array.fromBase64
        ? Uint8Array.fromBase64(encoded)
        : Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
      document.fonts.add(new FontFace(family, bytes, {weight}));
    }
  }`,
    { headers: { "Content-Type": "text/javascript" } }
  );
};
