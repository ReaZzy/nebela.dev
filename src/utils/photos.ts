import { places } from "@/content/places";
import { series } from "@/content/series";

interface Frame {
  id: string;
  caption: string;
  alt: string;
  width: number;
  height: number;
  ratio?: number;
  src: string;
  large: string;
  thumb: string;
  instagram?: string;
}

export interface Album {
  title: string;
  slug: string;
  frames: Frame[];
}

export const numberLabel = (index: number) => String(index + 1).padStart(2, "0");
export const pathFor = ({ slug }: Album) => `/photos/${slug}/`;

const byFile = new Map<string, string>();
const albums: Album[] = series.map(({ title, post, photos }) => ({
  title,
  slug: title.toLowerCase().replaceAll(" ", "-"),
  frames: photos.map(({ src, alt, width, height, ratio }, index) => {
    const instagram = `https://www.instagram.com/p/${post}/?img_index=${index + 1}`;
    byFile.set(src, instagram);
    const file = `/photos/series/${src}`;
    return {
      id: `frame-${src.replace("_", "-")}`,
      caption: alt,
      alt,
      width,
      height,
      ratio,
      src: file + ".webp",
      large: file + ".webp",
      thumb: file + "-thumb.webp",
      instagram,
    };
  }),
}));

export const ridge: Album = {
  title: "On the ridge",
  slug: "on-the-ridge",
  frames: places.map(({ id, name, alt, width, height, source }) => ({
    id,
    caption: name,
    alt,
    width,
    height,
    src: `/photos/${id}-small.webp`,
    large: `/photos/${id}.jpg`,
    thumb: `/photos/${id}-thumb.webp`,
    instagram: source ? byFile.get(source) : undefined,
  })),
};

export const galleries = [ridge, ...albums];
