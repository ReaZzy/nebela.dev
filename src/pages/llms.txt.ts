import { ME, absolute } from "@/constants/me";
import { getBlogPosts } from "@/utils/blog";
import { galleries, pathFor } from "@/utils/photos";

export function GET() {
  const posts = getBlogPosts()
    .map(
      (post) =>
        `- [${post.title}](${absolute(post.path + "article.md")}): ${post.description} (${post.dateLabel}, [web](${absolute(post.path)}), [JSON-LD](${absolute(post.path + "article.json")}))`
    )
    .join("\n");

  const albums = galleries
    .map(
      (album) =>
        `- [${album.title}](${absolute(pathFor(album))}): ${album.frames.length} photographs`
    )
    .join("\n");

  const body = `# ${ME.name}

> ${ME.position} in ${ME.location}. Writing on frontend engineering, test automation, and developer tools, alongside travel photographs.

## Writing

${posts}

## Pages

- [Home](${absolute("/")}): Latest writing and interactive landscape previews
- [Writing](${absolute("/blog/")}): Archive of all posts with Markdown, JSON-LD, EPUB, and PDF editions
- [About](${absolute("/about/")}): Background, work history, and contact links
- [CV](${absolute("/cv/")}): Curriculum vitae ([PDF](${absolute(ME.cv)}))
- [Photographs](${absolute("/photos/")}): ${galleries.length} travel photography series

## Photo Series

${albums}

## Feeds

- [RSS](${absolute("/rss.xml")}): Full-text RSS feed
- [JSON Feed](${absolute("/feed.json")}): Full-text JSON Feed
- [Sitemap](${absolute("/sitemap.xml")}): XML sitemap
`;

  return new Response(body, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
}
