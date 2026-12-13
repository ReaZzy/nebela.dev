# Reader checks

These results apply to the December 13 study of “I left frontend for SDET, then came back”. They cover the article view and its exports. They do not establish conformance for the website.

## Native reader

- Chromium checked the combined site and both standalone pages at 320, 390, 900 and 1440 CSS pixels. None had horizontal page overflow. Footnote links, return links and browser Back reached their targets.
- On the combined site at 390 pixels, Chapters and footnote navigation worked with JavaScript enabled and disabled. With scripting enabled, the headline opened the essay and Escape returned to the index.
- Mozilla Readability extracted the essay, both illustrations, all three code examples and the footnotes from all three pages. Browser-specific Reader Mode availability was not tested.
- EPUBCheck 5.4.0 found no errors or warnings. The four Node tests passed.

## Previous reader

The results below describe the earlier design with custom controls. They have not been repeated in full for the native reader.

### Reading

- Chromium and WebKit opened the article from the landing page and Work. The existing controls, theme, back navigation and chapter URLs were checked on desktop and phone layouts.
- The layout check covered 20 widths from 320 to 2,560 CSS pixels. At 320 and 1,440 pixels the article stayed within its viewport with the text setting at 200% and extra line spacing. A separate test applied external paragraph, word and letter spacing. The longest default body paragraph line sampled in either browser was 76 characters.
- The closing signature on a 390 by 806 pixel screen ended about 16 pixels above the bottom. No fixed bar covers the text. The narrow edge gesture has alternatives in the full-size chapter button, table of contents and reading-position slider.
- Both browsers passed checks for skip links, keyboard chapter movement, opening and dismissing tools, focus return, reduced motion, dragging the trail, cancelling a jump and changing reading position from the edge. The browser test for WebKit used Option-Tab to include links in keyboard traversal.
- At four widths the exported EPUB and PDF downloads matched the generated files byte for byte. Tests checked the Markdown and canonical link payloads with a simulated clipboard, plus the selectable text fallback when both clipboard methods failed.

### Contrast and accessibility

The following ratios use the actual foreground and page colors, rounded to two decimal places. They apply to the reader’s text.

| Paper | Body | Secondary text | Inline links |
| --- | ---: | ---: | ---: |
| Dark | 16.20 | 9.42 | 12.16 |
| Light | 16.41 | 8.01 | 8.56 |
| Warm | 13.74 | 7.79 | 8.13 |
| Black | 21.00 | 17.94 | 17.88 |

Automated axe-core checks reported zero violations across four viewport widths, the four tool views and the four paper choices. The checks included the available AAA rules. Axe flagged the chart text and some short control labels for human review. The chart uses the body and link colors above, solid and dashed lines, and a text explanation. The two size controls have descriptive accessible names. The social link has an expanded name starting with X.

This is a partial assessment against [WCAG 2.2](https://www.w3.org/TR/WCAG22/). A full audit would include people using screen readers, magnification, voice input and touch on physical devices. No WCAG AAA or PDF/UA certification is claimed.

### Files and parsing

- With JavaScript disabled and network access blocked, all three HTML versions showed the article, expanded chapters, contact links and download links. Mozilla Readability extracted the two article versions with the opening and closing paragraphs, four chapters, eight subsections, both drawings and all three code examples.
- The full-text RSS item parsed as XML. Its article body carried the chapter structure, code and image descriptions. The Markdown and RSS image URLs refer to the public site. The three HTML pages, PDF and EPUB embed their artwork for offline use.
- EPUBCheck 5.4.0 finished with zero errors and zero warnings. Every internal reference and section target was checked. The book has a nested table of contents, reflowable text and a glossary. It has not been tested on a physical e-reader.
- The five A4 pages were inspected visually. The PDF has searchable text, embedded fonts, a heading outline, language and title metadata, four links and tags for headings, code and both drawings with their descriptions.
- A clean build from the archived source produced byte-identical copies of the eight output files with the supplied print edition. The three included Node tests passed.
