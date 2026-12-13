import sharp from "sharp";

// Read dimensions from the same bytes we package for offline readers.
export async function inspectArtwork(src: string) {
  const { width, height, format } = await sharp("public" + src).metadata();
  return { width, height, type: format === "svg" ? "image/svg+xml" : "image/" + format };
}
