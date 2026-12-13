# nebela.dev

Astro generates the cover, Writing, individual posts, photo series, About and CV as separate HTML documents. Cloudflare serves the generated `404.html` for missing paths with HTTP 404. The deployment uses static assets only. The primary links, article text, contents, footnotes and photographs work without JavaScript.

## Architecture

- `src/pages/` owns public routes. Astro components render the HTML and `src/scripts/` adds optional interactions in TypeScript. Satori renders social cards at build time using its own JSX runtime.
- `src/utils/blog.ts` validates Markdown frontmatter with Astro’s Zod export. `src/lib/article.ts` compiles the shared article body before adding web-only controls. Keep the public section IDs stable for existing links.
- `src/components/Landscape.astro` renders the initial scene. The static cottage remains visible until the photograph and its matching alpha mask decode. `src/scripts/landscape.ts` handles input, loading and the animation clock. `src/scripts/scene/` draws the sky, terrain, weather and character from the same projection. Keep the 2000 × 1333 reference coordinates in `src/content/terrain.ts` aligned with each photo and mask.

## Image builds

The photo index uses responsive WebP covers. Album images and downloads keep their original URLs. Astro’s experimental incremental builds reuse generated covers and social cards when the build cache is available. The keys include hashes of files read outside Astro’s module graph. Include any new inputs in those hashes. HTML, articles and feeds regenerate on every build.

After the fonts load, `src/scripts/typography.ts` uses `fast-justify` to fit multiline text without changing its line count. Keep the source text and links in normal HTML. The browser handles controls, code, explicit line breaks, print and any text that cannot fit comfortably.

## Local development

Use Node.js 24.15 or newer and Bun. TypeScript is pinned to 6.0.3 because Astro’s checker does not yet support TypeScript 7. Install the locked packages with `bun install --frozen-lockfile`. Use `bun run dev` while editing. Run `bun run build` to generate `dist/`.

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
