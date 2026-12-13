# In frame

An offline study of nebela.dev. The essay supplies the letters that form the landscape. The character follows the terrain in each photograph.

## Open the study

Open `dist/index.html` for the landing page and the full transition, or `dist/essay.html` for the standalone reader. These files work offline. The author and contact links go to the public site, X or your email client.

Select the headline on the landing page. In the reader, the logotype returns to the index. Browser Back and Escape work too. Both “Back to all posts” links return to Writing. In the standalone reader they open the public blog index, and the logotype opens the public homepage.

On desktop, the sidebar stays in place. The active chapter expands to show its subsections and collapses when you leave it. On mobile, the header scrolls away and sharing and downloads follow the footnote. Tap the miniature landscape at the top to open Chapters or drag horizontally to move through the essay. The SDET reference links to a note at the end of the essay. Follow its return arrow to resume reading.

After building, run `node edition/compare-trails.mjs` to generate `dist/walking-progress.html`. The comparison shares the article’s walker and terrain. The default mobile reader gives the walker and gray percentage a separate 32 px row above the text, plus the device safe area. Append `?trail=clock` for the corner timer, `?trail=badge` for the corner percentage or `?trail=split` to see both numbers. The previous `ridge`, `panorama` and `glimpse` options remain available. Chapter folds take 145 ms and respect reduced motion.

On wide columns, `edition/justify.js` uses `fast-justify` to fit longer paragraphs after fonts load. Narrow columns, short paragraphs, print and script-free readers use normal browser wrapping. The build bundles the typesetter locally with esbuild.

The article follows the system color scheme and reduced motion preference. Use browser zoom or Reader Mode for reading preferences. On wide screens the walker shows reading progress on the landscape selected on the landing page. Reading time uses 225 words per minute, rounded up.

## Build a copy

Use Node.js 22 or later. Run these commands in the directory containing this file.

```sh
npm ci --ignore-scripts
npm test
```

The test builds the files in `dist/` and checks their contents. For a build alone, use `npm run build`. To place only the combined site at a different location, run `node build.mjs /path/to/preview.html`. No server is needed.

- `article.md` is the essay source. Its image links point to the existing public drawings. The reader, EPUB and PDF carry local copies.
- `dist/essay.html` embeds PDF and EPUB downloads and the Markdown source. Copy Markdown copies the plain source and briefly shows “Copied” on success. Downloads, chapters, selectable Markdown and footnotes work without scripts.
- `dist/article.html` is the lighter static page. Keep it alongside `article.md`, `article.json`, `feed.xml`, `essay.epub` and `essay.pdf`. The alternate links in its head point to these files. All reading text and diagrams are available in the initial HTML.
- `dist/article.json` includes the article as plain text with BlogPosting metadata. `dist/feed.xml` includes the full text, code examples and the two public image URLs. This is a local sample of the feed.
- `edition/story.mjs` parses the Markdown and provides editorial metadata, footnotes, drawing dimensions and the figure explaining the visibility of engineering work. The chapter structure and exports come from the same source.
- `edition/view.mjs`, `edition/reader.css` and `edition/reader.js` build and enhance the semantic article. `edition/trails.json` stores the eight miniature landscapes with their terrain samples. The standalone essay uses the Swiss ridge.
- `edition/epub.mjs` builds an EPUB 3 book with nested navigation, illustrations, a chart and linked footnotes. The ebook uses the device's fonts.
- `exports/essay.pdf` is the checked print edition included with this study. After changing any article content, use `npm run editions` to refresh it and rebuild the other formats. Set `CHROME_PATH` to a Chrome or Chromium executable if the Playwright browser is unavailable. Print font instances are already included. Recreating them with `edition/print-fonts.py` requires fontTools and Brotli.
- `edition/print.css` sets page breaks for this essay. Review them after editorial changes.

The study has no publishing step. The original published article and canonical URL are unchanged.

## Photographs

Travel and Run carry on to the next landscape when they finish a route. Pause motion, open the essay or use Close-up to stay in one place. Photo and Code stay with their chosen photograph.

Use the arrows or swipe across the stack to change the landscape. A turn finishes before the next gesture can start one. The front print opens the original. The place name opens the same photograph printed with words from the essay. These eight pictures form the **On the ridge** album. The other albums are available in Photos.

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

Cycle with `j` and `k`. Use `c` for a close-up and `a` to play all four. **Intro** or `r` replays E-ink Ridgeline. Sound starts muted. The sketch follows the system preference for reduced motion.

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

Run `node --test edition/typography.test.mjs` after building to check text integrity, resizing and footnote navigation with a locally installed Playwright Chromium.
