import { readFileSync } from "node:fs";
import type { APIRoute } from "astro";

// Install binary faces before the first line wraps. Keep the two reading
// fonts shared across pages, without loading the pixel face on an article.
const groups = {
  text: [
    ["Geist", "geist", "100 900"],
    ["Mono", "geist-mono", "100 900"],
  ],
  pixel: [["Geist Pixel", "GeistPixelVF", "400"]],
};

export function getStaticPaths() {
  return Object.entries(groups).map(([group, faces]) => ({
    params: { group },
    props: { faces },
  }));
}

export const GET: APIRoute = ({ props }) => {
  const fonts = (props.faces as string[][]).map(([family, file, weight]) => [
    family,
    weight,
    readFileSync(`public/fonts/${file}.woff2`, "base64"),
  ]);
  return new Response(
    `if (window.FontFace && document.fonts) {
    for (const [family, weight, encoded] of ${JSON.stringify(fonts)}) {
      let bytes;
      if (Uint8Array.fromBase64) bytes = Uint8Array.fromBase64(encoded);
      else {
        const data = atob(encoded);
        bytes = new Uint8Array(data.length);
        for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i);
      }
      document.fonts.add(new FontFace(family, bytes, {weight}));
    }
  }`,
    { headers: { "Content-Type": "text/javascript" } }
  );
};
