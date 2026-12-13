import type { APIRoute } from "astro";
import { markdown, postPaths, type BlogPost } from "@/utils/blog";
export function getStaticPaths() {
  return postPaths();
}
export const GET: APIRoute<{ post: BlogPost }> = ({ props }) =>
  new Response(markdown(props.post), {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
