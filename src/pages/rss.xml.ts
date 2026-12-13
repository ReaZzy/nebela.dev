import rss from "@astrojs/rss";
import { getBlogPosts } from "@/utils/blog";
import { renderPost } from "@/lib/article";
import { ME, absolute } from "@/constants/me";

export async function GET() {
  const items = await Promise.all(
    getBlogPosts().map(async (post) => ({
      title: post.title,
      pubDate: post.date,
      description: post.description,
      link: absolute(post.path),
      content: (await renderPost(post)).content,
    }))
  );
  return rss({
    title: `Writing by ${ME.name}`,
    description: "Frontend engineering, test automation and the work behind a release.",
    site: absolute("/blog/"),
    xmlns: { atom: "http://www.w3.org/2005/Atom" },
    items,
    customData: `<language>en</language><atom:link href="${absolute("/rss.xml")}" rel="self" type="application/rss+xml"/>`,
  });
}
