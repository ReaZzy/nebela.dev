import { bytes, read, uri } from "./story.mjs";

// The same variable face supplies the cover, running heads and social cards.
// Embed it once so the offline study has identical metrics on first paint.
export const pixelFace = `/*!${read("landings/fonts/Geist-LICENSE.txt")} */
@font-face {
  font-family: "Geist Pixel";
  font-display: swap;
  src: url(${uri("font/woff2", bytes("landings/fonts/GeistPixelVF.woff2"))}) format("woff2");
}`;
export const sections = pixelFace + "\n" + read("landings/sections.css");
