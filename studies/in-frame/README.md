# In frame

An offline sketch of nebela.dev. The essay supplies the letters that form the landscape. The character follows the terrain in each photograph.

Run `node build.mjs` in this folder and open `dist/index.html`. An optional output path builds a single HTML file wherever you choose. The build uses Node.js built-ins. Astro leaves this sketch out of the site.

## Reading

Select the headline. The same field notes signature, title and first paragraph stay in place. The walker on the ridge follows your reading position in the left margin on wide screens and just below the text on smaller screens. Tap the trail to open **Chapters**. Choose a heading or drag the vertical bookmark to move through the essay. A second tap closes the index.

Drag along the landscape to preview a section name and percentage while the text stays in place. Release to jump, or slide off the trail vertically to cancel. With the trail focused, the arrow keys step between chapters, Home and End go to the ends, and Enter opens the index. Escape closes the index first, then returns to Writing.

The closing signature draws once per visit to the essay. Paused and reduced-motion readers see the ink immediately.

**Mark place** saves a passage in this browser. The **Markdown** link saves a copy of the essay.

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
- `script/arrows.js` follows the title into the essay. `script/pace.js` draws a separate crop for the reading position.
- `script/trail.js` measures chapter positions, previews sections and writes the closing signature. `style/trail.css` lays out the index and its touch targets.
- `style/layout.css` includes the font notices for Geist, Geist Mono and Newsreader.
