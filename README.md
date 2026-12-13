# nebela.dev

Astro generates the cover, Writing, individual posts, photo series, About and CV as separate HTML documents. The Cloudflare worker renders missing pages with HTTP 404. The primary links, article text, contents, footnotes and photographs work without JavaScript.

## Local development

Install the locked packages with `bun install --frozen-lockfile`. Use `bun run dev` while editing. Run `bun run build` to generate `dist/`.

| Command                | Coverage                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------- |
| `bun run check`        | TypeScript and Astro diagnostics                                                                   |
| `bun run lint`         | Source, scripts and tests                                                                          |
| `bun run test`         | Clean build, internal links, metadata, Readability, feeds and downloads                            |
| `bun run test:browser` | Built pages in Chromium and WebKit, keyboard navigation, disabled scripts, axe and overflow checks |
| `bun run pdf`          | Rebuild and refresh the printable editions                                                         |

The browser tests use locally installed Playwright browsers and intercept all page requests. Install any missing browsers with `bunx playwright-core install chromium webkit`. The PDF export uses Chromium and also accepts `CHROME_PATH`.

## Publishing a post

Add `src/posts/<slug>.md` with a title, description and quoted publication date in `YYYY-MM-DD` format. Use a second-level heading for each section and third-level headings for the outline. Keep the filename stable. If a heading changes, map its new generated ID to the original public ID in `anchors`.

Each build generates the reader, Markdown, JSON-LD, RSS, JSON Feed, social images and sitemap from that source. Put article drawings in `public/writing/`. A standalone image with a title gets a visible caption.

Set `downloads: [epub, pdf]` to offer both editions. The build creates EPUB automatically. After editing a post that offers PDF, run `bun run pdf` and review the new file in `public/blog/<slug>/article.pdf` before publishing. Keeping the PDF in the project lets the hosting build run without a browser.

## Updating the site

- `src/content/experience.ts` supplies work history for About and CV. Keep the public CV free of phone numbers. When updating `public/cv.pdf`, check the visible contact details and embedded links against `src/constants/me.ts`.
- `src/content/places.ts` describes the eight cover photographs. `src/content/series.ts` describes the other albums. Keep each frame ID stable so shared photo links keep working.
- `src/constants/me.ts` supplies profile links and author metadata. The reading view shows only the publication date and reading time below the headline.
