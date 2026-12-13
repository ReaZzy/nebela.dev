# Photos · Index

From the in-frame directory run `node photo-studies/build.mjs`. Open `dist/photos.html` to compare Ridge, Margin, Prints, Ledger and Albums. The normal `dist/index.html` opens on the homepage and uses Ridge without comparison controls. Both pages work offline. To open a specific layout use a query such as `photos.html?layout=prints`.

The gallery shares the landing page’s Graphite and Paper setting. Arrow keys, swiping, the index and the series selector change the current frame. Downloads use the embedded JPEG or WebP file. Instagram links use the carousel ID and one-based position from the catalogue. The homepage selections reuse matching entries where available.

Use an optional `description` on a catalogue picture to display a caption. Keep `alt` for the screen reader. A short `name` replaces the numbered frame label in the index.

Open `dist/footers.html` to go straight to Photos. The footer pairs the photographer credit with a preview of the next series.

For padded exports the optional `crop` in the catalogue is the visible width divided by the visible height. The gallery centers that crop inside the image and aligns the image and links with the left edge of the photo column. Downloads retain the source file.
