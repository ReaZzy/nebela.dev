import { author, canonical, desc, esc, home, title } from "./story.mjs";
import { places } from "../places.mjs";

export const size = { width: 1200, height: 630 };

// Use the same titles, places and canonical URLs in the cards and the HTML.
// A fragment never reaches a link-preview crawler, so each view has a real path.
export const cards = [
  {
    id: "home",
    view: "writing",
    url: home,
    headline: author,
    description: `Writing and photographs by ${author}.`,
    scene: "cottage",
    key: "1",
  },
  {
    id: "blog",
    view: "all-writing",
    url: home + "blog/",
    headline: "All writing",
    description: `Essays by ${author}.`,
    scene: "glacier",
    key: "4",
  },
  {
    id: "article",
    view: "essay",
    url: canonical,
    headline: title,
    description: desc,
    scene: "evening",
    key: "4",
  },
  {
    id: "photos",
    view: "photos",
    url: home + "photos/",
    headline: "Photos",
    description: `Photographs from the road by ${author}.`,
    scene: "saxer",
    key: "2",
  },
  {
    id: "about",
    view: "about",
    url: home + "about/",
    headline: "About me",
    description: `${author} on software engineering, running and photography.`,
    scene: "sunlight",
    key: "3",
  },
].map((card) => {
  const name = card.id === "home" ? author : card.headline + " · " + author;
  const place = places.find(({ id }) => id === card.scene);
  const file = `og/ridge/${card.id}.png`;
  return {
    ...card,
    name,
    path: new URL(card.url).pathname.slice(1),
    file,
    image: home + file,
    alt: `${name}. ${place.alt}, printed in the words of the essay.`,
  };
});

export const pageInfo = Object.fromEntries(
  cards.map(({ view, path, url, name, description, image, alt }) => [
    view,
    {
      path,
      url,
      type: view === "essay" ? "article" : "website",
      shared: { title: name, description, image, "image:alt": alt },
    },
  ])
);

export function shareHead(id) {
  const { view } = cards.find((card) => card.id === id);
  const { url, type, shared } = pageInfo[view];
  const meta = (attr, prefix, fields) =>
    Object.entries(fields)
      .map(([key, value]) => `<meta ${attr}="${prefix}:${key}" content="${esc(String(value))}">`)
      .join("\n    ");
  return `<title>${esc(shared.title)}</title>
    <meta name="author" content="${esc(author)}">
    <meta name="description" content="${esc(shared.description)}">
    <link rel="canonical" href="${esc(url)}">
    ${meta("property", "og", {
      type,
      site_name: author,
      url,
      ...shared,
      "image:type": "image/png",
      "image:width": size.width,
      "image:height": size.height,
    })}
    ${meta("name", "twitter", { card: "summary_large_image", ...shared })}`;
}
