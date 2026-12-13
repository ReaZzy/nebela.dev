# Reader and accessibility checks

Tested on 13 December 2026 against the generated study files. The combined study has four views. The standalone reader and the smaller HTML article bring the total to six.

## Results

Lighthouse 13.8.0 scored all 24 accessibility snapshots **100/100** in Chromium 147. Each cell below represents a separate snapshot with normal motion.

| View | 390 × 844 light | 390 × 844 dark | 1440 × 900 light | 1440 × 900 dark |
| --- | ---: | ---: | ---: | ---: |
| Writing | 100 | 100 | 100 | 100 |
| About | 100 | 100 | 100 | 100 |
| Photos | 100 | 100 | 100 | 100 |
| Essay inside the study | 100 | 100 | 100 | 100 |
| Standalone essay | 100 | 100 | 100 | 100 |
| Static article | 100 | 100 | 100 | 100 |

[How Lighthouse scores accessibility](https://developer.chrome.com/docs/lighthouse/accessibility/scoring) explains which checks contribute to the score. Manual checks do not contribute. A full [WCAG 2.2](https://www.w3.org/TR/WCAG22/) review would also require human assessment. Screen readers, voice control, physical e-readers and PDF/UA conformance remain unverified.

- **Browser checks** passed 27 tests in Chromium and the 23 shared accessibility tests in both WebKit and Firefox. The shared tests use axe-core 4.14.1 and include available WCAG A, AA, AAA and best-practice rules. There were zero reported violations in the tested views, chapter dialog, close-up or landscape editor. An additional Chromium pass checked all six views with forced colors.
- **Navigation** covers the skip links, keyboard controls, direct chapter URLs, browser history, footnote and return link, focus restoration, gallery selection, rapid frame changes, editor and undo. Keyboard shortcuts for the landscape only apply while it has focus.
- **Preferences** cover the initial system theme, explicit choice, storage denial, changes to system motion preferences, manual pause and a script-free reading path. The ordinary and blocked clipboard paths are covered. The fallback selects the Markdown source for manual copying.
- **Reflow** covered 88 combinations of viewport, page and text settings in Chromium, including 320 CSS pixels, landscape phones, doubled root font size and increased word, letter, line and paragraph spacing. There was no horizontal page overflow. At 12 widths from 320 to 2560 CSS pixels the longest sampled paragraph or list line in Chromium and WebKit was 72 characters.
- **Contrast** was also checked separately from axe. For the home and About views, 4,384 text regions were compared with the rendered background across eight landscapes, three viewport sizes and both themes. All samples cleared 7:1 for normal text or 4.5:1 for large text. This samples specific scenes and sizes, not every frame of the animation.

### Reader colors

These ratios compare the reader's foreground colors against its plain background. They exclude photographs and the hand-drawn diagrams.

| Theme | Body | Secondary text | Inline links |
| --- | ---: | ---: | ---: |
| Dark | 16.20:1 | 9.42:1 | 12.16:1 |
| Light | 16.41:1 | 9.55:1 | 9.42:1 |

## Parsing and export

Ten build and parsing tests passed. Mozilla Readability 0.6.0 extracted the title, author, publication date, headings, paragraphs, lists, both drawings, chart caption, three code samples and footnote from all three HTML files without executing page scripts. These checks compare the extracted blocks to the source article and reject control text in the result. Each browser decides independently when to offer Reader Mode.

Full-text RSS and JSON Feed contain the same HTML, with absolute image and note links. The tests compare the feeds with the article, check the plain text in JSON Feed and JSON-LD, and verify Markdown fidelity. The article head links to all six alternate formats. The Nu HTML Checker found no HTML markup errors in the three files. This check excluded CSS diagnostics.

EPUBCheck 5.4.0 validated the EPUB with zero errors and zero warnings. The five-page PDF has tags and searchable text. The tests compare the embedded PDF and EPUB downloads to the files produced by the build. Offline HTML, PDF and EPUB contain their own images. The Markdown and feeds refer to the public originals.

## Repeat the checks

Run these commands from `studies/in-frame` with Node.js 22.19 or newer. Browser tests open local files directly.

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
BROWSER=firefox node --test "$firefox_check/edition/accessibility.test.mjs"
```

Lighthouse is optional. Its dependencies can live outside the project. The command checks the active view and theme in each snapshot, prints the scores and fails if any score falls below 100 or an audit reports an error.

```sh
audit="$(mktemp -d)"
npm install --prefix "$audit" --ignore-scripts lighthouse@13.8.0 puppeteer-core@26.1.0
LIGHTHOUSE_DEPS="$audit" npm run test:lighthouse
```

For the independent book check, run `java -jar /path/to/epubcheck.jar dist/essay.epub`. The separate contrast sampling, text measurements, forced-color inspection and markup checks above describe this review and run outside the npm suites.
