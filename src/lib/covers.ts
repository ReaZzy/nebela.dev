import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { galleries } from "@/utils/photos";

// Preserve the catalogue's centered 3:2 crop, including its zoom on matted photos.
// Never upscale. The full album and download URLs continue to use the originals.
export const covers = Promise.all(
  galleries.map(async (album) => {
    const frame = album.frames[0];
    const source = "public" + frame.src;
    const digest = createHash("sha256")
      .update(await readFile(source))
      .digest("hex");
    const zoom = frame.ratio ? 1.34 : 1;
    const native = Math.min(frame.width, frame.height * 1.5) / zoom;
    const max = 3 * Math.floor(Math.min(864, native) / 3);
    const widths = [360, 576].filter((width) => width < max * 0.9);
    const variants = [...widths, max].map((width) => {
      const file = `${album.slug}-${width}`;
      return {
        file,
        src: `/photos/covers/${file}.webp`,
        width,
        source,
        zoom,
        cacheKey: `${digest}-${width}-${zoom}-q76`,
      };
    });
    return { album, frame, variants };
  })
);
