import type { MarkdownInstance } from "astro";
import { absolute } from "@/constants/me";

interface Frontmatter {
  title: string;
  published: string;
  description: string;
  downloads?: ("epub" | "pdf")[];
  anchors?: Record<string, string>;
}

const files = import.meta.glob<MarkdownInstance<Frontmatter>>("/src/posts/*.md", { eager: true });
const format = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});
const posts = Object.entries(files)
  .map(([file, source]) => {
    const slug = file.split("/").pop()!.slice(0, -3);
    const { title, description, published, downloads = [] } = source.frontmatter;
    const date = new Date(published);
    const path = `/blog/${slug}/`;
    const words = source.rawContent().trim().split(/\s+/).length;
    return {
      file,
      slug,
      title,
      description,
      path,
      date,
      published,
      downloads,
      dateLabel: format.format(date),
      minutes: Math.max(1, Math.ceil(words / 220)),
    };
  })
  .sort((a, b) => b.date.getTime() - a.date.getTime());

export type BlogPost = (typeof posts)[number];
export const getBlogPosts = () => posts;
export const sourceFor = (post: BlogPost) => files[post.file];
export const postPaths = () =>
  posts.map((post) => ({ params: { slug: post.slug }, props: { post } }));

// Keep relative images useful when the Markdown is pasted into a different reader.
export function markdown(post: BlogPost) {
  const content = sourceFor(post)
    .rawContent()
    .trim()
    .replace(
      /!\[([^\]]*)\]\((\/[^\s)]+)(?: "([^"]+)")?\)/g,
      (_, alt, src, caption) =>
        `![${alt}](${absolute(src)})` + (caption ? "\n\n_" + caption.replaceAll("*", "") + "_" : "")
    );
  return `# ${post.title}\n\n${post.dateLabel} · ${post.minutes} min read · [Read online](${absolute(post.path)})\n\n${content}\n`;
}
