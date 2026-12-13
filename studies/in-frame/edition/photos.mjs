import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";
import { bytes, uri } from "./story.mjs";
import { places } from "../places.mjs";

export const photoFile = ({ file }) =>
  "photos/" + (file === "glacier" ? "" : "selected/") + file + ".jpg";

// Keep the colour plate and its cutout registered across both resolutions.
// The gallery can reuse these sizes on phones. Downloads retain the original.
async function makePlate(full, mask, width) {
  const [ink, matte] = await Promise.all([
    sharp(full).resize({ width }).webp({ quality: 87, effort: 3 }).toBuffer(),
    sharp(mask).resize({ width }).png().toBuffer(),
  ]);
  return { ink, matte, photo: uri("image/webp", ink), mask: uri("image/png", matte) };
}

// The next-series teaser is three small prints. Index their natural
// dimensions too so the gallery can reserve its space before decoding.
export async function prepareGallery(files, folder) {
  const gallery = new Map();
  await Promise.all(
    [...files].map(async (file) => {
      const source = bytes(file);
      const thumbnail = file.replace(".webp", "-thumb.webp");
      const image = sharp(source);
      const { width, height } = await image.metadata();
      // A standalone build embeds the originals, but still needs their aspect ratios.
      if (folder) {
        await image
          .resize({ width: 152, height: 152, fit: "inside" })
          .webp({ quality: 80, effort: 3 })
          .toFile(join(folder, thumbnail));
        writeFileSync(join(folder, file), source);
      }
      gallery.set(file, { thumbnail, width, height });
    })
  );
  return gallery;
}

export async function preparePhotos(folder) {
  const out = join(folder, "photos");
  mkdirSync(join(out, "gallery"), { recursive: true });
  const plates = await Promise.all(
    places.map(async (place) => {
      const { id } = place;
      const full = bytes(photoFile(place));
      const mask = bytes("art/landscape/" + id + ".png");
      const [regular, small, thumb] = await Promise.all([
        makePlate(full, mask, 1440),
        makePlate(full, mask, 912),
        sharp(full).resize({ width: 152 }).webp({ quality: 82, effort: 3 }).toBuffer(),
      ]);
      writeFileSync(join(out, id + ".jpg"), full);
      writeFileSync(join(out, id + "-thumb.webp"), thumb);
      for (const [suffix, plate] of [
        ["", regular],
        ["-small", small],
      ]) {
        const file = join(out, id + suffix);
        writeFileSync(file + ".webp", plate.ink);
        writeFileSync(file + ".png", plate.matte);
        // A file: tab cannot read pixels from a relative image in some
        // browsers. Only the local preview needs the bundled data URLs.
        writeFileSync(
          file + ".js",
          'document.getElementById("cut-' +
            id +
            '").src="' +
            plate.mask +
            '";\n' +
            'document.getElementById("p' +
            id +
            '").src="' +
            plate.photo +
            '";\n'
        );
      }
      return regular;
    })
  );
  return plates[0];
}
