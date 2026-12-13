import type { APIRoute } from "astro";
import { postPaths, type BlogPost } from "@/utils/blog";
import { renderPost } from "@/lib/article";
export function getStaticPaths() {
  return postPaths();
}
export const GET: APIRoute<{ post: BlogPost }> = async ({ props }) => {
  const { schema, text } = await renderPost(props.post);
  return new Response(JSON.stringify({ ...schema, articleBody: text }, null, 2) + "\n", {
    headers: { "Content-Type": "application/ld+json; charset=utf-8" },
  });
};
