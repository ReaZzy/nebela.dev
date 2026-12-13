# In frame

An offline study of nebela.dev. The essay supplies the letters that form the landscape. The character follows the terrain in each photograph.

## Open the study

Open `dist/index.html` for the landing page and the full transition, or `dist/essay.html` for the standalone reader. These files work offline. The author and contact links go to the public site, X or your email client.

Select the headline to open the essay. In the combined study, the logotype returns to the index. Escape returns to the page you opened the essay from. Normal Back and Forward navigation preserves the reading position. In the standalone reader the logotype opens the public homepage.

The sun or moon switches between light and dark. The first visit follows the device, including later system changes until the reader makes a choice. The choice is saved on the current origin when storage is available. Browsers can isolate storage for individual local files.

On desktop, the sidebar holds the chapter list, reading time, progress, contact links and downloads. On mobile, the header scrolls away. The miniature landscape has a 44 px touch target with a 28 px drawing. Tap it to open Chapters or drag horizontally to move through the essay. Arrow keys move between sections when that control has focus. Contact and download links follow the footnote.

Paragraphs use native line wrapping and the browser scrolls the document. Use browser zoom, text settings or Reader Mode. Reading time uses 225 words per minute, rounded up. The article, headings, footnote, selectable Markdown and downloads work without JavaScript. The combined file opens straight to the essay in that case.

The optional study `node edition/compare-trails.mjs` generates `dist/walking-progress.html`. Use `?trail=clock`, `?trail=badge` or `?trail=split` to compare progress indicators in the reader.

## Build a copy

Use Node.js 22 or later. Run these commands in the directory containing this file.

```sh
npm ci --ignore-scripts
npm test
```

The test builds the files in `dist/` and checks their contents. For a build alone, use `npm run build`. To place only the combined site at a different location, run `node build.mjs /path/to/preview.html`. No server is needed.

- `article.md` is the essay source. Its image links point to the existing public drawings. The reader, EPUB and PDF carry local copies.
- `dist/essay.html` embeds PDF and EPUB downloads and the Markdown source. Copy Markdown copies the plain source and briefly shows “Copied” on success. Downloads, chapters, selectable Markdown and footnotes work without scripts.
- `dist/article.html` is the lighter static page. Keep it alongside `article.md`, `article.json`, `feed.xml`, `feed.json`, `essay.epub` and `essay.pdf`. The alternate links in its head point to these files. All reading text and diagrams are available in the initial HTML.
- `dist/article.json` includes plain text and BlogPosting metadata. `dist/feed.xml` (RSS 2.0) and `dist/feed.json` (JSON Feed 1.1) contain the full essay, code, figure descriptions and links to the original images. JSON Feed also carries a plain text version. The HTML head advertises all six alternate formats.
- `edition/story.mjs` parses the Markdown and provides editorial metadata, footnotes, drawing dimensions and the figure explaining the visibility of engineering work. The chapter structure and exports come from the same source.
- `edition/view.mjs`, `edition/reader.css` and `edition/reader.js` build and enhance the semantic article. `edition/trails.json` stores the eight miniature landscapes with their terrain samples. The standalone essay uses the Swiss ridge.
- `edition/epub.mjs` builds an EPUB 3 book with nested navigation, illustrations, a chart and linked footnotes. The ebook uses the device's fonts.
- `exports/essay.pdf` is the checked print edition included with this study. After changing any article content, use `npm run editions` to refresh it and rebuild the other formats. Set `CHROME_PATH` to a Chrome or Chromium executable if the Playwright browser is unavailable. Print font instances are already included. Recreating them with `edition/print-fonts.py` requires fontTools and Brotli.
- `edition/print.css` sets page breaks for this essay. Review them after editorial changes.

The study has no publishing step. The original published article and canonical URL are unchanged.

## Photographs

Travel and Run carry on to the next landscape when they finish a route. Pause motion, open the essay or use Close-up to stay in one place. Photo and Code stay with their chosen photograph.

Use the arrows or swipe across the stack to change the landscape. A turn finishes before the next gesture can start one. The front print and place name both open the original photograph. These eight pictures form the **On the ridge** album. The other albums are available in Photos.

The sky, ground, and reading strip all come from the selected photograph. Look closely at the green letters in Nebela to see the ridge. Opening the essay fades the sky and leaves a miniature of the landscape to track your place.

Each view crops its photograph at a single scale. Lightroom Classic’s Select Landscape masks preserve small features such as chimneys, gaps between branches, and the overhang in the ice. The foreground stays fixed while a separate layer adds steam, drifting snow, spray, and reflected light. Pause motion to hold the weather and character still.

## Characters

| Key | Character | Gesture on the landscape                                                     |
| --- | --------- | ---------------------------------------------------------------------------- |
| 1   | Travel    | Hold to look ahead. Release to walk or tap an edge to move to another place. |
| 2   | Photo     | Point at a detail. Hold to look through the lens.                            |
| 3   | Run       | Tap to jump or hold to pick up speed.                                        |
| 4   | Code      | Press `i` to type, `Enter` to print a line and `u` to undo it.               |

Try **Travel** on the Irish coast. Tap the water to dive, then tap the rock to swim ashore and climb. The canopy opens only on sustained drops with enough clearance for a glide. **Run** can leap, swim, and slide down the ice. **Photo** and **Code** use a skiff on the water.

Click the signature to cycle through characters. With keyboard focus on the landscape, cycle with `j` and `k` or use the numbers above. Use the arrow keys to move, Space to act, `c` for a close-up and `a` to play all four. Press `r` to replay the opening and `s` to toggle sound, which starts muted. Escape closes the editor or close-up.

The sketch follows the system preference for reduced motion. The pause button at the edge of the landscape also stops the weather, character and page transitions. The reader respects that choice.

## Source

- `build.mjs` defines the cast, assembles the scripts and embeds the assets.
- `places.mjs` defines the framing and walking route for each of the seven supplied photographs and the glacier. The stack, intro and reading trail share this order.
- `art/landscape/` contains the eight refined masks at native resolution. Alpha controls coverage. Gray identifies surfaces such as water, grass and ice.
- `art/` holds the signature, four characters and the original essay drawings.
- `script/land.js` projects the source and handles transitions. `script/print.js` prints the essay through the masks and finds nearby footholds.
- `script/terrain.js` handles swimming, shore contact, climbing, gliding, and the skiff.
- `script/skylight.js` samples the light above each ridge and shades the index and signature.
- `script/scenery.js` anchors the movement to each photograph. `script/photos.js` controls the print stack.
- `script/navigation.js` connects the index and the essay. `script/arrows.js` handles the headline gesture.
- `style/layout.css` includes the font notices for Geist, Geist Mono and Newsreader.

## Verify the study

See [Reader and accessibility checks](reader-checks.md) for the Playwright, axe, Lighthouse, Mozilla Readability and export checks. The browser tests open the generated files directly.
