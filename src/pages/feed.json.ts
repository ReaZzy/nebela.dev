import { getBlogPosts } from "@/utils/blog";
import { renderPost } from "@/lib/article";
import { ME, absolute } from "@/constants/me";

export async function GET() {
  const items = await Promise.all(
    getBlogPosts().map(async (post) => {
      const { content, text } = await renderPost(post);
      const url = absolute(post.path);
      return {
        id: url,
        url,
        title: post.title,
        summary: post.description,
        date_published: post.date.toISOString(),
        content_html: content,
        content_text: text,
      };
    })
  );
  return new Response(
    JSON.stringify(
      {
        version: "https://jsonfeed.org/version/1.1",
        title: `Writing by ${ME.name}`,
        home_page_url: absolute("/blog/"),
        feed_url: absolute("/feed.json"),
        language: "en",
        authors: [{ name: ME.name, url: absolute("/about/") }],
        items,
      },
      null,
      2
    ) + "\n",
    { headers: { "Content-Type": "application/feed+json; charset=utf-8" } }
  );
}
