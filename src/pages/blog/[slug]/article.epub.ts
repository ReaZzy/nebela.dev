import type { APIRoute } from "astro";
import { postPaths, type BlogPost } from "@/utils/blog";
import { makeEpub } from "@/lib/epub";

export function getStaticPaths() {
  return postPaths().filter(({ props }) => props.post.downloads.includes("epub"));
}
export const GET: APIRoute<{ post: BlogPost }> = async ({ props }) => {
  const file = await makeEpub(props.post);
  return new Response(new Uint8Array(file), {
    headers: { "Content-Type": "application/epub+zip" },
  });
};
