import type { APIRoute, InferGetStaticPropsType } from "astro";
import sharp from "sharp";
import { covers } from "@/lib/covers";

export async function getStaticPaths() {
  return (await covers).flatMap(({ variants }) =>
    variants.map(({ file, cacheKey, ...props }) => ({ params: { file }, props, cacheKey }))
  );
}

export const GET: APIRoute<InferGetStaticPropsType<typeof getStaticPaths>> = async ({ props }) => {
  const { source, width, zoom } = props;
  const height = (width * 2) / 3;
  const left = Math.round((width * (zoom - 1)) / 2);
  const top = Math.round((height * (zoom - 1)) / 2);
  const image = await sharp(source)
    .resize(width + 2 * left, height + 2 * top)
    .extract({ left, top, width, height })
    .webp({ quality: 76, effort: 6 })
    .toBuffer();
  return new Response(new Uint8Array(image), { headers: { "Content-Type": "image/webp" } });
};
