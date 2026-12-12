# In frame

An offline study for nebela.dev. The published essay and five landscapes share the same type. The characters walk on the contour of the selected photograph.

From the repository root, run

```sh
node studies/in-frame/build.mjs
```

Open `studies/in-frame/dist/index.html` in a browser. The build uses only Node.js built-ins. An optional output path produces a standalone HTML file anywhere you choose. Astro does not include this study in the site.

## Try it

Choose a character with `1`–`6` or cycle with `j` and `k`. Use `c` for a close-up, `a` for the whole sequence and `Esc` to go back. Sound is opt-in. The sketch respects reduced motion.

| Character | Gesture on the landscape                                                                                                              |
| --------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Travel    | Hold to look ahead. Release to walk or tap an edge to move to another place.                                                          |
| Photo     | Open the camera, drag to frame and tap to focus. Hold Shoot to focus and release to capture. Tap your print to review or save a JPEG. |
| Rain      | Tap to brace. Hold to build a gust or swipe sideways to knock him over. Release to let him recover.                                   |
| Run       | Tap to jump or hold to pick up speed.                                                                                                 |
| Code      | Press `i` to type, `Enter` to print your line and `u` to undo it.                                                                     |
| Rest      | Drag the sun along the ridge. Tap to watch it set or rise.                                                                            |

The camera works with the included photographs. It keeps one capture per place in memory until you reload. The essay’s Revisit control saves a marked passage in the browser.

## Editing

- `build.mjs` defines the cast, assembles the two script scopes in order and embeds the assets.
- `art/` holds the signature, figures and shared wraparound glasses.
- `script/acts.js` controls the rain and the fall. `script/rest.js` places the sun behind each skyline.
- `script/print.js` paints the landscape with text. `style/home.css` styles the print stack.
- `style/layout.css` includes the font notices for Geist, Geist Mono and Newsreader.
