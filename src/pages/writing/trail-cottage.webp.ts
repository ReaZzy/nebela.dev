import sharp from "sharp";

// Keep the original PNG addressable while serving a lighter, transparent progress strip.
export async function GET() {
  const trail = await sharp("public/writing/trail-cottage.png").webp({ quality: 90 }).toBuffer();
  return new Response(new Uint8Array(trail), { headers: { "Content-Type": "image/webp" } });
}
