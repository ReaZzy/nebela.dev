# Landing page comparison

The main study at [index.html](../dist/index.html) now uses N5. Its build also writes [n5.html](../dist/landings/n5.html) as a self-contained copy for offline use. Pick a thumbnail or drag along the photo rail to change the landscape. Select the current photo again to open the original. With keyboard focus on the rail, the arrow keys move between places, Home and End go to the first and last, and Enter opens the photo. The address can specify an initial landscape, for example `n5.html?scene=saxer`.

The [comparison](../dist/landings/index.html) opens on N5, N4 and A5. **All** shows the ten working designs. The star saves a local shortlist. Use `[` and `]` to step through the current selection, **Original** to compare with the study, and **Aa** to try a title across designs. A trial title has no effect on the published essay, its metadata or the writing list.

## Build locally

From the study directory, with the project and study dependencies installed, run

```sh
node landings/build.mjs
node landings/capture.mjs
node landings/verify.mjs
```

The build produces a separate copy of the study in `dist/landings/`. It leaves the main build alone. Capture uses Chrome and the workspace copy of Sharp to make desktop and phone previews in both themes. Set `CHROME_PATH` to select a Chromium binary. Run `BROWSER=webkit AUDIT=0 node landings/verify.mjs` to repeat the navigation and landscape checks with the Playwright WebKit browser installed.

To regenerate just one preview, run `node landings/capture.mjs a4`. To build a separate file with only one model's designs, run `node landings/build.mjs astra` or `node landings/build.mjs neon` after the main comparison build.

## Content and type

The study has one published post. The shared record in `kit.mjs` reads its title, date, summary, opening paragraph and reading time from the study's edition. Connect that record to the latest published entry when integrating a design into a blog with multiple posts. The cover layouts use the supplied text and link directly to the reader.

[Geist Pixel](https://vercel.com/font) is included under the SIL Open Font License in `fonts/`. A1, A2, N1 and N4 pair it with [Michelangelus](https://microsoft.design/articles/designing-michelangelus/). For those four, install the faces from the [Microsoft download](https://www.microsoft.com/en-us/download/details.aspx?id=108856) locally or extract the four original TTF files into the ignored `dist/landings/fonts/` directory before building. The fallback is Geist Sans. Keep the Microsoft font files local. They are excluded from source control.

## The lower landscape

The original controls retain their measured space because the landscape renderer uses it to position the photograph and the character. The new controls use the study's photo selection and navigation handlers. The verification script compares the original geometry and rendered pixels below the controls at four screen sizes. It also checks the reading and archive links, keyboard photo changes and accessibility of each new composition.
