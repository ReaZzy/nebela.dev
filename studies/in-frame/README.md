# In frame

An offline study of nebela.dev using the N5 Viewfinder layout and Geist Pixel. The essay supplies the letters that form the landscape. The character follows the terrain in each photograph.

## Open the study

Open `dist/index.html` for the interactive study, `dist/blog.html` for All writing, or `dist/essay.html` for the standalone reader. Keep the `dist/` folder together. If you need one file, use `dist/portable.html`. All of these work offline. External profile and contact links open their usual destinations.

**All writing** lists each essay with its date, reading time, synopsis, EPUB, PDF and Copy Markdown. The table of contents lives inside the essay. Open All writing from the landing page to keep your chosen photograph. The writer sits on the ridge or shore and types a passage from the essay. Use Pause motion to hold the scene still.

**About** offers a direct CV download. The build uses `exports/maksym-nebela-cv.pdf` unchanged. The essay’s PDF generation command never rewrites the CV.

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

The test builds the files in `dist/` and checks their contents. For a build alone, use `npm run build`. To write a single self-contained copy to another location, run `node build.mjs /path/to/preview.html`. No server is needed.

- `dist/index.html` loads its scripts and assets locally. The first view requests the selected landscape, its matching mask and eight small thumbnails. Other pictures and books load on demand. Phones can reuse the smaller landscape in Photos. The download link always points to the original.
- `dist/portable.html` embeds the gallery, scene art and downloads. It is larger because it can travel on its own.
- `article.md` is the essay source. Its image links point to the existing public drawings. The reader, EPUB and PDF carry local copies.
- `dist/blog.html` contains a native list and feed discovery links. Keep it with `index.html`, `article.html` and the article’s companion files. The links to the article and downloads work without scripts.
- `dist/essay.html` embeds PDF and EPUB downloads and the Markdown source. Copy Markdown copies the plain source and briefly shows “Copied” on success. Downloads, chapters, selectable Markdown and footnotes work without scripts.
- `dist/article.html` is the lighter static page. Keep it alongside `article.md`, `article.json`, `feed.xml`, `feed.json`, `essay.epub` and `essay.pdf`. The alternate links in its head point to these files. All reading text and diagrams are available in the initial HTML.
- `dist/article.json` includes plain text and BlogPosting metadata. `dist/feed.xml` (RSS 2.0) and `dist/feed.json` (JSON Feed 1.1) contain the full essay, code, figure descriptions and links to the original images. JSON Feed also carries a plain text version. The HTML head advertises all six alternate formats.
- `edition/story.mjs` parses the Markdown and provides editorial metadata, footnotes, drawing dimensions and the figure explaining the visibility of engineering work. The chapter structure and exports come from the same source.
- `edition/view.mjs`, `edition/reader.css` and `edition/reader.js` build and enhance the semantic article. `edition/trails.json` stores the eight miniature landscapes with their terrain samples. The standalone essay uses the Swiss ridge.
- `edition/epub.mjs` builds an EPUB 3 book with nested navigation, illustrations, a chart and linked footnotes. The ebook uses the device's fonts.
- `exports/essay.pdf` is the checked print edition included with this study. After changing any article content, use `npm run editions` to refresh it and rebuild the other formats. Set `CHROME_PATH` to a Chrome or Chromium executable if the Playwright browser is unavailable. Print font instances are already included. Recreating them with `edition/print-fonts.py` requires fontTools and Brotli.
- `edition/print.css` sets page breaks for this essay. Review them after editorial changes.

The study has no publishing step. The original published article and canonical URL are unchanged.

## Ridgeline previews

The five approved 1200 × 630 PNG files live in `exports/og/ridge/`. A normal build copies them to `dist/og/ridge/`. No browser is needed for that step. Each page includes its own canonical URL, Open Graph and Twitter card tags, dimensions and image description in the initial HTML.

| Page | Public path | Landscape |
| --- | --- | --- |
| Home | `/` | Cottage |
| All writing | `/blog/` | Glacier |
| Essay | `/blog/fe-sdet-fe-here-is-why/` | Alpine dusk |
| Photos | `/photos/` | Swiss peaks |
| About | `/about/` | Irish hills |

The build writes an `index.html` at each path. On a host, page turns use those paths so shared links resolve without JavaScript. The offline study retains fragment navigation and the portable file works on its own.

To reprint the cards after changing the design, run `npm run og` with Playwright Chromium installed. The generator uses the same scene rendering, type and character art as the homepage, in reduced motion. Review the five PNGs before committing them. The canonical URLs refer to nebela.dev. Building the study locally does not deploy it.

## Photographs

Use the arrows, select a thumbnail or drag along the photo rail. The arrow keys follow the rail’s columns. Home and End go to the first and last thumbnail. Select the current photo again or use the place name to open the original. The eight cover pictures form the **On the ridge** album. The other albums are available in Photos.

Hover or focus a thumbnail to lift the image within its fixed target. In Photos, only the changing digits of the counter fade. Each end of the frame list softens wherever more rows remain to scroll. Keyboard focus stays clear and forced colors disable the fade.

Travel and Run carry on to the next landscape when they finish a route. Pause motion, open the essay or use Close-up to stay in one place. Photo and Code stay with their chosen photograph.

The sky, ground and reading trail come from the selected photograph. Opening All writing carries the landscape into the desk while its new crop develops. Opening the essay keeps the heading and date aligned when the words wrap the same way. The smaller version of the landscape tracks your reading progress.

Each view crops its photograph at a single scale. Lightroom Classic’s Select Landscape masks preserve small features such as chimneys, gaps between branches, and the overhang in the ice. The foreground stays fixed while a separate layer adds steam, drifting snow, spray, and reflected light. Pause motion to hold the weather and character still.

## Characters

| Key | Character | Gesture on the landscape                                                     |
| --- | --------- | ---------------------------------------------------------------------------- |
| 1   | Travel    | Hold to look ahead. Release to walk or tap an edge to move to another place. |
| 2   | Photo     | Point at a detail. Hold to look through the lens.                            |
| 3   | Run       | Tap to jump or hold to pick up speed.                                        |
| 4   | Code      | Press `i` to type, `Enter` to print a line and `u` to undo it.               |

Try **Travel** on the Irish coast. Tap the water to dive, then tap the rock to swim ashore and climb. The canopy opens only on sustained drops with enough clearance for a glide. **Run** can leap, swim, and slide down the ice. **Photo** and **Code** stay on shore.

Select the name on the cover to cycle through characters. With keyboard focus on the landscape, cycle with `j` and `k` or use the numbers above. Use the arrow keys to move, Space to act, `c` for a close-up and `a` to play all four. Press `r` to replay the opening and `s` to toggle sound, which starts muted. Escape closes the editor or close-up.

The sketch follows the system preference for reduced motion. The pause button at the edge of the landscape also stops the weather, character and page transitions. The reader respects that choice.

## Source

- `build.mjs` defines the cast and assembles the pages. `edition/photos.mjs` makes smaller copies of the negatives, masks and thumbnails with Sharp. `script/rolls.js` lists the gallery photographs.
- `places.mjs` defines the framing and walking route for each of the seven supplied photographs and the glacier. The rail, intro and reading trail share this order.
- `art/landscape/` contains the eight refined masks at native resolution. Alpha controls coverage. Gray identifies surfaces such as water, grass and ice.
- `art/` holds the signature, four characters and the original essay drawings.
- `script/press.js` projects the photograph. `script/land.js` chooses the crop and handles transitions. `script/print.js` prints the essay through the masks and finds nearby footholds.
- `edition/archive.mjs` builds both versions of All writing. `edition/archive.js` renders its landscape in short passes. `edition/figure.css` sets the light palette for every character.
- `script/terrain.js` handles swimming, climbing, gliding and where each character meets the shore.
- `script/skylight.js` samples the light above each ridge and controls how much of it reaches the text.
- `script/scenery.js` anchors the movement to each photograph. `script/photos.js` changes the scene and `script/rail.js` handles thumbnail selection.
- `script/navigation.js` connects the landing page, About, Photos, All writing and the essay. `landings/neon/v2/n5.mjs` provides the shared N5 typography and layout. The [comparison](landings/README.md) keeps earlier designs separate.
- `style/layout.css` includes the font notices for Geist, Geist Mono and Newsreader.

## Verify the study

See [Reader and accessibility checks](reader-checks.md) for the Playwright, axe, Lighthouse, Mozilla Readability and export checks. Browser tests use local files. One test intercepts requests locally to check Data Saver and slow image loads. After building and installing Chromium, run `node edition/measure-phone.mjs` to profile the interaction sequence with 4× CPU slowdown.
