# Reader and accessibility checks

Tested on 13 December 2026 against the generated study files. The combined study has five views. Standalone versions of All writing, the reader and the smaller HTML article bring the total to eight.

## Results

Lighthouse 13.8.0 scored all 32 accessibility snapshots **100/100** in Chromium 147. Each cell below represents a separate snapshot with normal motion.

| View | 390 × 844 light | 390 × 844 dark | 1440 × 900 light | 1440 × 900 dark |
| --- | ---: | ---: | ---: | ---: |
| Writing | 100 | 100 | 100 | 100 |
| About | 100 | 100 | 100 | 100 |
| Photos | 100 | 100 | 100 | 100 |
| All writing inside the study | 100 | 100 | 100 | 100 |
| Standalone All writing | 100 | 100 | 100 | 100 |
| Essay inside the study | 100 | 100 | 100 | 100 |
| Standalone essay | 100 | 100 | 100 | 100 |
| Static article | 100 | 100 | 100 | 100 |

[How Lighthouse scores accessibility](https://developer.chrome.com/docs/lighthouse/accessibility/scoring) explains which checks contribute to the score. Manual checks do not contribute. A full [WCAG 2.2](https://www.w3.org/TR/WCAG22/) review would also require human assessment. Screen readers, voice control, physical e-readers and PDF/UA conformance remain unverified.

- **Browser checks** passed 50 tests in Chromium and the 44 shared accessibility tests in both WebKit and Firefox. The shared tests use axe-core 4.14.1 and include available WCAG A, AA, AAA and best-practice rules. There were zero reported violations in the tested views, chapter dialog, close-up or landscape editor. An additional Chromium pass checked all eight views with forced colors. Both themes are tested against the actual SVG face colors, including the gallery and the miniature reader.
- **Navigation** covers the skip links, keyboard controls, direct chapter URLs, browser history, footnote and return link, focus restoration, returning from an essay to All writing, gallery selection, stationary frame numbers, thumbnail hover, frame list fades, rapid frame changes, editor and undo. Returning from Photos puts keyboard focus on the last selected thumbnail. A direct link such as `?scene=glacier#photos` keeps the matching row visible in short windows. The tests interrupt transitions and check for leftover controls and duplicate images. Keyboard shortcuts for the landscape only apply while it has focus.
- **Preferences** cover the initial system theme, explicit choice, storage denial, changes to system motion preferences, manual pause and a script-free reading path. The ordinary and blocked clipboard paths are covered. The fallback selects the Markdown source for manual copying.
- **Reflow** covered 240 combinations per engine across all eight views in Chromium, Firefox and WebKit. The checks included 320 CSS pixels, landscape phones, doubled root font size and increased word, letter, line and paragraph spacing. No page overflowed horizontally. An additional 68 cover layouts per engine checked controls for overlap and clipping. At 12 widths from 320 to 2560 CSS pixels the longest sampled paragraph or list line in the three HTML editions was 78 characters in Chromium, 70 in Firefox and 67 in WebKit.
- **Contrast** was also sampled in Chromium with motion reduced, using foreground colors and screenshots with the text hidden. Each view was tested across all eight landscapes, eight viewport sizes and both themes. The lowest sampled contrast was 8.41:1 in 2,400 regions on the cover and 8.19:1 in 9,744 regions on About, including the end of the page where scrollable. These are snapshots of the tested states. Other animation frames and display settings can differ.
- **Sharing previews** were checked without running JavaScript at all five canonical paths and in the flat blog and essay editions. Each Open Graph and Twitter image matches its approved 1200 × 630 PNG and includes an image description. The hosted navigation test uses local request interception to check direct links, Back, Forward and reloads in all three engines.

### Reader colors

These ratios compare the reader's foreground colors against its plain background. They exclude photographs and the hand-drawn diagrams.

| Theme | Body | Secondary text | Inline links |
| --- | ---: | ---: | ---: |
| Dark | 16.20:1 | 9.42:1 | 12.16:1 |
| Light | 16.41:1 | 9.55:1 | 9.42:1 |

## Phone performance

A 390 × 844 phone viewport at 2× pixel density requested about 0.64 MB for the opening view. Warming the next landscape brought the total to 0.76 MB. Data Saver skipped that step. The previous all-in-one N5 file was 16.09 MB. These are uncompressed file sizes from requests intercepted locally in Chromium, WebKit and Firefox. The shared test checks that the first Data Saver view stays under 750,000 bytes. Use `dist/index.html` for the lightweight version and `dist/portable.html` for single-file sharing.

For the timings below, Chromium opened local files in fresh contexts with touch enabled, four reported logical cores and 4× CPU slowdown. Each value is the median of three runs. The script changed character and scenery, opened All writing and the essay, returned to the gallery, stepped a photo and switched themes.

| Measurement | Previous standalone N5 | Current N5 with separate assets |
| --- | ---: | ---: |
| First frame with the landscape canvas | 1,322 ms | 546 ms |
| Longest main-thread task during the run | 106 ms | 116 ms |
| Time above 50 ms summed across long tasks | 272 ms | 99 ms |

The Chromium transition checks at 390 × 844 and 1440 × 900 recorded zero layout shift entries, including entries associated with recent input. The tests also check that the headline clears the opening paragraph as the reader appears.

These timings describe a local simulation. Real devices, GPU performance and network latency will vary. After building and installing Chromium, run `node edition/measure-phone.mjs` with other browser checks stopped. Pass an earlier local `index.html` path to measure that build instead. The script prints the three samples and their medians.

## Parsing and export

Fourteen build and parsing tests passed. Mozilla Readability 0.6.0 extracted the title, author, publication date, headings, paragraphs, lists, both drawings, chart caption, three code samples and footnote from all three HTML files without executing page scripts. These checks compare the extracted blocks to the source article and reject control text in the result. Each browser decides independently when to offer Reader Mode.

Full-text RSS and JSON Feed contain the same HTML, with absolute image and note links. The tests compare the feeds with the article, check the plain text in JSON Feed and JSON-LD, and verify Markdown fidelity. The article head links to all six alternate formats. The archive exposes its article link, downloads and feed discovery without JavaScript. The Nu HTML Checker found no HTML markup errors in the five generated HTML files. This check excluded CSS diagnostics.

EPUBCheck 5.4.0 validated the EPUB with zero errors and zero warnings. The five-page PDF has tags and searchable text. The tests compare EPUB and PDF downloads from All writing byte for byte with the generated editions. Copy Markdown must return the exact article source. A separate About test compares the downloaded CV byte for byte with the supplied PDF. Offline HTML, PDF and EPUB contain their own images. The Markdown and feeds refer to the public originals.

## Repeat the checks

Run these commands from `studies/in-frame` with Node.js 22.19 or newer. Browser tests use local files. The network checks also intercept requests and serve the generated files from disk.

```sh
npm ci --ignore-scripts
npm test
npm exec -- playwright-core install chromium webkit
npm run test:browser
BROWSER=webkit node --test edition/accessibility.test.mjs
```

The Firefox run used a separate Playwright Core 1.66.0 install with Firefox 162. To repeat it without changing the project's locked browser tools, copy the shared tests into a temporary directory that reads the same built files.

```sh
firefox_check="$(mktemp -d)"
npm install --prefix "$firefox_check" --ignore-scripts playwright-core@1.66.0 axe-core@4.14.1
"$firefox_check/node_modules/.bin/playwright-core" install firefox
mkdir "$firefox_check/edition"
cp edition/accessibility.test.mjs "$firefox_check/edition/"
ln -s "$PWD/dist" "$firefox_check/dist"
ln -s "$PWD/exports" "$firefox_check/exports"
BROWSER=firefox node --test "$firefox_check/edition/accessibility.test.mjs"
```

Lighthouse is optional. Its dependencies can live outside the project. The command checks the active view and theme in each snapshot, prints the scores and fails if any score falls below 100 or an audit reports an error.

```sh
audit="$(mktemp -d)"
npm install --prefix "$audit" --ignore-scripts lighthouse@13.8.0 puppeteer-core@26.1.0
LIGHTHOUSE_DEPS="$audit" npm run test:lighthouse
```

For the independent book check, run `java -jar /path/to/epubcheck.jar dist/essay.epub`. The separate contrast sampling, text measurements, forced-color inspection and markup checks above describe this review and run outside the npm suites.
