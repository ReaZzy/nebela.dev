import type { APIRoute } from "astro";
import { ME } from "@/constants/me";
import { getBlogPosts } from "@/utils/blog";
import { cardDigest, generateOgImage, type ShareCard } from "@/lib/og";

export const prerender = true;

export async function getStaticPaths() {
  const pages: (ShareCard & { slug: string })[] = [
    {
      slug: "home",
      title: ME.name,
      label: "Writing and photos",
      description: "Software engineer in Prague.",
      character: "daypack",
    },
    {
      slug: "blog",
      title: "Writing",
      label: ME.name,
      description: "Frontend engineering, test automation and the work behind a release.",
      character: "code",
    },
    {
      slug: "about",
      title: "Hi, I’m Maksym.",
      label: "About",
      description: "I build AI developer tools and data recovery interfaces at Veeam in Prague.",
      character: "daypack",
    },
    {
      slug: "photos",
      title: "Photographs",
      label: "Photos by me",
      description: "From Ireland and Prague to Auckland.",
      character: "camera",
    },
    {
      slug: "cv",
      title: ME.name,
      label: "CV",
      description: `${ME.position} · ${ME.location}`,
      character: "code",
    },
    ...getBlogPosts().map((post) => ({
      slug: `blog/${post.slug}`,
      title: post.title,
      description: post.description,
      label: `${post.dateLabel} · ${post.minutes} min read`,
      character: "code" as const,
    })),
  ];
  const digest = await cardDigest(pages);
  return pages.map(({ slug, ...props }) => ({
    params: { slug },
    props,
    cacheKey: digest + JSON.stringify(props),
  }));
}

export const GET: APIRoute = async ({ props }) => {
  const png = await generateOgImage(props as ShareCard);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
