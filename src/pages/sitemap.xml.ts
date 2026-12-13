import { absolute } from "@/constants/me";
import { getBlogPosts } from "@/utils/blog";
import { galleries, pathFor } from "@/utils/photos";

export function GET() {
  const pages = [
    "/",
    "/blog/",
    ...getBlogPosts().map((post) => post.path),
    "/photos/",
    ...galleries.map(pathFor),
    "/about/",
    "/cv/",
  ];
  const urls = pages.map((path) => `  <url><loc>${absolute(path)}</loc></url>`).join("\n");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls}
</urlset>
`,
    { headers: { "Content-Type": "application/xml; charset=utf-8" } }
  );
}
