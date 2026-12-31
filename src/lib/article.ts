import { fromHtml } from "hast-util-from-html";
import { toHtml } from "hast-util-to-html";
import { toText } from "hast-util-to-text";
import { h, s } from "hastscript";
import { visit } from "unist-util-visit";
import type { Element, Root } from "hast";
import { paths } from "@/constants/icons";
import { absolute, person } from "@/constants/me";
import { sourceFor, type BlogPost } from "@/utils/blog";
import { readFile } from "node:fs/promises";
import { inspectArtwork } from "./artwork";

export interface Chapter {
  id: string;
  text: string;
  items: { id: string; text: string }[];
}

const icon = (parts: string[], name = "") =>
  s(
    name ? `svg.icon.${name}` : "svg.icon",
    {
      width: 20,
      height: 20,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 1.8,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      ariaHidden: "true",
      focusable: "false",
    },
    parts.map((d) => s("path", { d }))
  );

function permalink({ id, text }: Pick<Chapter, "id" | "text">) {
  return h(
    "a.permalink",
    { href: "#" + id, ariaLabel: "Link to " + text, title: "Link to this section" },
    icon([
      "M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 6m2 4a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 18",
    ])
  );
}

// Keep a trailing icon with the word it belongs to, without putting invisible
// joiners in the text readers copy or in the accessible name of the heading.
function attachIcon(parent: Element, link: Element) {
  const end = parent.children.at(-1);
  const word = end?.type === "text" && end.value.match(/\S+\s*$/u)?.[0];
  if (end?.type === "text" && word) {
    end.value = end.value.slice(0, -word.length);
    parent.children.push(h("span.keep", [word, link]));
  } else parent.children.push(link);
}

// Preserve the public fragment IDs, including the original notes and backlinks.
function noteId(id: string) {
  return id.replace(/^user-content-fnref-/, "ref-").replace(/^user-content-fn-/, "note-");
}

function notes(el: Element) {
  const props = el.properties;
  if (props.id === "footnote-label") {
    props.id = "footnotes";
    delete props.className;
    el.children = [{ type: "text", value: "Notes" }];
  }
  if ("dataFootnotes" in props) props.ariaLabelledBy = ["footnotes"];
  if (typeof props.id === "string" && props.id.startsWith("user-content-fn")) {
    props.id = noteId(props.id);
    if (el.tagName === "li") props.tabIndex = -1;
  }
  if ("dataFootnoteRef" in props) {
    delete props.ariaDescribedBy;
    props.role = "doc-noteref";
    props.ariaLabel = "Footnote " + toText(el);
  }
  if ("dataFootnoteBackref" in props) props.role = "doc-backlink";
}

function standaloneImage(block: Element) {
  const [img] = block.children;
  if (block.children.length !== 1 || img?.type !== "element" || img.tagName !== "img") return;
  const src = String(img.properties.src);
  const [caption, comment] = String(img.properties.title ?? "").split("*");
  delete img.properties.title;
  const figure = h("figure", { className: src.endsWith(".svg") ? "graph" : "sketch" }, [
    img,
    ...(caption || comment
      ? [h("figcaption", h("p", comment ? [caption, h("em", comment)] : caption))]
      : []),
  ]);
  Object.assign(block, figure);
}

function feedBody(root: Root, url: string) {
  const feed = structuredClone(root);
  visit(feed, "element", (el) => {
    for (const key of ["src", "href"]) {
      const value = el.properties[key];
      if (typeof value === "string") el.properties[key] = new URL(value, url).href;
    }
    // Feed readers do not load the site's theme styles.
    if (el.tagName === "img" && el.properties.src) {
      const file = new URL(String(el.properties.src)).pathname;
      if (file === "/writing/pipeline.png" || file === "/writing/testing.png")
        el.properties.style = "background-color:#161c19;max-width:100%;height:auto";
      if (file === "/writing/visibility.svg")
        el.properties.style = "background-color:#fafaf4;max-width:100%;height:auto";
    }
    delete el.properties.tabIndex;
  });
  return toHtml(feed);
}

// Make a web edition from the same semantic body that feeds and text parsers receive.
function enhance(root: Root, chart: string | undefined) {
  const site = new URL(absolute("/"));
  const chapters: Chapter[] = [{ id: "opening", text: "Opening", items: [] }];
  visit(root, "element", (el) => {
    const { tagName, properties: props } = el;
    if (/^h[234]$/.test(tagName)) {
      const heading = { id: String(props.id), text: toText(el) };
      props.tabIndex = -1;
      if (tagName === "h2") chapters.push({ ...heading, items: [] });
      if (tagName === "h3") chapters.at(-1)!.items.push(heading);
      if (heading.id !== "footnotes") attachIcon(el, permalink(heading));
    }
    if (tagName === "p") {
      const last = el.children.at(-1);
      if (last?.type === "element" && last.properties.role === "doc-backlink") {
        el.children.pop();
        attachIcon(el, last);
      }
    }
    if (tagName === "a" && typeof props.href === "string" && /^(https?:)?\/\//i.test(props.href)) {
      if (new URL(props.href, site).origin !== site.origin) {
        attachIcon(el, icon(paths.external, "external"));
      }
    }
    if (props.role === "doc-backlink") {
      // Text-only readers can discard a whole note if its last link has no text.
      el.children = [
        icon(["M20 5v6a4 4 0 0 1-4 4H4m5 5-5-5 5-5"]),
        h("span.visually-hidden", String(props.ariaLabel)),
      ];
    }
    if (tagName === "figure") {
      const image = el.children[0];
      if (image?.type !== "element" || image.tagName !== "img" || !image.properties.src) return;
      const src = String(image.properties.src);
      if (chart && src === "/writing/visibility.svg") {
        const svg = fromHtml(chart.trim(), { fragment: true }).children[0] as Element;
        el.children[0] = svg;
      } else {
        image.properties.loading = "lazy";
        image.properties.decoding = "async";
        el.children[0] = h("a.enlarge", { href: src, title: "Enlarge drawing" }, image);
      }
    }
  });
  return chapters;
}

// Routes share the compiled editions during static generation. A fresh Markdown
// module gets its own entry when Astro reloads the post in development.
const editions = new WeakMap<BlogPost, ReturnType<typeof compilePost>>();
export function renderPost(post: BlogPost) {
  let edition = editions.get(post);
  if (!edition) {
    edition = compilePost(post);
    editions.set(post, edition);
  }
  return edition;
}

async function compilePost(post: BlogPost) {
  const source = sourceFor(post);
  const { anchors } = post;
  const url = absolute(post.path);
  const root = fromHtml(await source.compiledContent(), { fragment: true });
  const images: string[] = [];
  const artwork: Promise<void>[] = [];
  visit(root, "element", (el) => {
    const p = el.properties;
    if (el.tagName === "p") standaloneImage(el);
    if (el.tagName === "img") {
      const src = String(p.src);
      images.push(absolute(src));
      if (src.startsWith("/writing/") && !src.endsWith(".svg")) {
        artwork.push(
          inspectArtwork(src).then(({ width, height }) => {
            p.width = width;
            p.height = height;
          })
        );
      }
    }
    if (typeof p.id === "string") p.id = anchors[p.id] ?? p.id;
    if (typeof p.href === "string" && p.href.startsWith("#")) {
      const id = p.href.slice(1);
      p.href = "#" + (anchors[id] ?? noteId(id));
    }
    notes(el);
  });
  await Promise.all(artwork);
  const chart = images.includes(absolute("/writing/visibility.svg"))
    ? await readFile("public/writing/visibility.svg", "utf8")
    : undefined;
  const text = toText(root).trim();
  const content = feedBody(root, url);
  const chapters = enhance(root, chart);
  const schema = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": url,
    headline: post.title,
    description: post.description,
    author: person,
    url,
    mainEntityOfPage: url,
    datePublished: post.published,
    inLanguage: "en",
    timeRequired: `PT${post.minutes}M`,
    image: images.length ? images : [absolute(`/og/blog/${post.slug}.png`)],
    articleSection: chapters
      .filter((c) => c.id !== "opening" && c.id !== "footnotes")
      .map((c) => c.text),
    wordCount: text.split(/\s+/).length,
  };
  return { html: toHtml(root), chapters, content, text, schema };
}
