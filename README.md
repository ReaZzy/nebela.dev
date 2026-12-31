# nebela.dev

Astro generates the cover, Writing, individual posts, photo series, About and CV as separate HTML documents. Cloudflare serves static assets first and the generated `404.html` for missing paths with HTTP 404. A Worker handles reading events and the private stats page. The primary links, article text, contents, footnotes and photographs work without JavaScript.

## Architecture

- `src/pages/` owns public routes. Astro components render the HTML and `src/scripts/` adds optional interactions in TypeScript. Satori renders social cards at build time using its own JSX runtime.
- `src/utils/blog.ts` validates Markdown frontmatter with Astro’s Zod export. `src/lib/article.ts` compiles the shared article body before adding web-only controls. Keep the public section IDs stable for existing links.
- `src/components/Landscape.astro` shows an inline impression of the selected scene while its photograph and mask load. The script-free page uses a static cottage. `src/scripts/landscape.ts` handles input, loading and the animation clock.
- Home, About and Writing share one landscape through Astro’s client router. After a swap, bind controls to the incoming page and measure the final layout before starting a new print. The outgoing sky, ridge and character stay visible while the next scene develops.
- In `src/scripts/scene/`, `renderer.worker.ts` prepares the print and draws weather and dissolves while the character keeps moving on the main thread. Both the worker and the incremental fallback use `develop.ts`. Keep the 2000 × 1333 reference coordinates in `src/content/terrain.ts` aligned with each photo and mask.
- The renderer reuses finished prints and skies in memory. IndexedDB keeps up to twelve recent scenes with a 48 MiB limit on their pixel and path data. A reload still plays the opening and starts live weather. Bump `VERSION` in `src/scripts/scene/cache.ts` when changing the source images, static ink, sampling or palette.

## First paint

The head starts the landscape worker and selected photograph and mask before the inline fonts. On reload, a matching IndexedDB print can skip both image requests. A miss starts the originals immediately. If storage stalls, the renderer starts the downloads after 300 ms on reload or 40 ms during a scene change. Dissolves keep a start time per printed mark and preserve each pixel's original alpha blend.

At build time, `scripts/module-preloads.ts` reads the client bundle's static imports and adds `rel="modulepreload"` links for each page's shared modules. The main-thread renderer stays on demand for browsers that need it.

Run `sh scripts/subset-fonts.sh` with `fonttools[woff]` to regenerate the three Latin WOFF2 files from `public/fonts/`. The subsets retain the original variation coordinates for weights 400–900 and pixel headings using `ELSH` 0–40. If the design uses other values, adjust the ranges in that script. The full faces remain available for other characters.

Photo pages share their path prefix with the images. Keep the long-lived cache rules in `public/_headers` scoped to image extensions so album HTML revalidates and each image matches a single rule.

## Image builds

The landscape samples colour from the gallery’s 912px WebP previews. Preserve the full crop when replacing them. The original PNG masks define the projection, walking paths and water boundaries. After the opening fade, weather redraws at most 30 times per animation second while the actor follows the display refresh rate.

On the cover, click the name or the character to cycle roles. Walkers and runners can startle birds once per landscape where there’s room above the route. The glacier stays still apart from its existing weather and character motion. The photographer takes one automatic shot per landscape. Tap the scene to aim and shoot again, or press ↑ with the character focused. Only the active photographer loads the gallery JPEG. The reveal uses the same crop and silhouette as the print, up to the original photo’s resolution.

The photo index uses responsive WebP covers. Album images and downloads keep their original URLs. Astro’s experimental incremental builds reuse generated covers and social cards when the build cache is available. The keys include hashes of files read outside Astro’s module graph. Include any new inputs in those hashes. HTML, articles and feeds regenerate on every build.

Headings use native balanced wrapping and body copy uses `text-wrap: pretty`. Keep text and links in normal HTML so they reflow on resize and in print.

## Local development

Use Node.js 24.15 or newer and Bun. Run `bun run tsc` for TypeScript 7.0.2. The compiler is installed as `typescript7` because `astro check` requires the TypeScript 6 compiler API under the package name `typescript`. The combined check runs both. Install the locked packages with `bun install --frozen-lockfile`. Use `bun run dev` while editing. Run `bun run build` to generate `dist/`.

| Command                | Coverage                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------ |
| `bun run check`        | TypeScript and Astro diagnostics                                                                       |
| `bun run lint`         | Source, scripts and tests                                                                              |
| `bun run test`         | Build, internal links, metadata, Readability, feeds, downloads and Oracles                             |
| `bun run test:oracles` | TanStack Oracles for album navigation, reading progress, landscape projection, theme and cover history |
| `bun run test:gaps`    | Mutation checks for album navigation and reading position                                              |
| `bun run test:browser` | Rendered oracles, interaction, motion and accessibility tests in Chromium and WebKit                   |
| `bun run pdf`          | Rebuild and refresh the printable editions                                                             |

The browser tests use locally installed Playwright browsers and intercept all page requests. Install any missing browsers with `bunx playwright-core install chromium webkit`. The PDF export uses Chromium and also accepts `CHROME_PATH`.

To rerun the rendered TanStack Oracles against an existing build, use `bun run test:oracles --mode chromium` or `bun run test:oracles --mode webkit`. They resize every sitemap page and the 404 page, reload shared scenes, step through each album in the lightbox, simulate image and Markdown copy failures, check keyboard focus and reader link restoration, and compare print colors across themes. Layout measurements use reduced motion. The homepage strip and lightbox checks also exercise normal motion to catch jumps during keyboard navigation and focus loss during the closing fade.

## Reading stats

Run `bun run stats:dev` for the full site with local D1. It applies the local migrations, builds the site and starts Wrangler on loopback. Open [the article](http://127.0.0.1:8787/blog/the-last-console-log/) and then [the dashboard](http://127.0.0.1:8787/stats). Use the port Wrangler prints if it differs. Refresh the dashboard to see new events. The preview uses `STATS_PREVIEW=local` only on HTTP at `127.0.0.1`. Never set that variable in Cloudflare. Normal `bun run dev` uses Astro without tracking.

The dashboard defaults to the last 30 UTC days. Select an article and period or bookmark a filtered page like `/stats?post=the-last-console-log&days=7`.

D1 keeps one row per UTC day and article in `readership`. Each request increments one counter for an open, 30 active seconds, halfway, an estimated finish, a PDF or EPUB click, or a successful Markdown copy. Each counter can increment once per page load. Reloads count again. Each increment belongs to the UTC day it arrives, so a read can cross midnight. Counts cannot tell you how many distinct people read a post.

The browser checks progress and active time in memory. A finish requires three active minutes, a visit to the middle and at least 90% progress. Hidden time and idle time beyond 60 seconds are excluded. A direct jump to Notes does not qualify. Every request body contains an article slug and counter name. Only opens include a source category. The browser omits credentials and limits the referrer to the site origin. Do Not Track and Global Privacy Control suppress counting in the browser and at the endpoint.

There are no analytics cookies, visitor IDs, per-reader rows, locations, or stored reading durations. Clean article links work by default. The rate limit is shared across readers at each Cloudflare location. Blocking, interrupted requests, public event submissions and traffic spikes can affect counts. Cloudflare still handles network requests and maintains its own operational and Access logs. Worker observability is disabled in Wrangler.

The browser classifies the referring site locally. Missing referrers count as Direct / unknown. Unrecognized sites count as Other. Optional known tags like `?utm_source=linkedin`, `?utm_source=hn` and `?utm_source=x` override the referrer. The analytics endpoint accepts only predefined categories. D1 stores open counts separately in `traffic_sources` by UTC day, article and category. No source is attached to progress or exports. The dashboard shows a category once it reaches five opens across the selected articles and period. Smaller counts still contribute to overall opens and remain in D1.

### Cloudflare configuration

The `READINGS` binding in `wrangler.jsonc` points to the `nebela-readership` database. Check for pending migrations with `bun wrangler d1 migrations list READINGS --remote`. For future schema changes, run `bun wrangler d1 migrations apply READINGS --remote` before deploying code that needs them.

The [self-hosted Access application](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/) **Nebela reading stats** protects `nebela.dev/stats` and its subpaths. Its **Nebela stats owner** policy allows only the owner's email. Keep `/api/read` and the blog public.

The Worker [validates the Access token](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/validating-json/) before reading D1. Keep RS256 signing enabled. If the team or application changes, update `ACCESS_TEAM` (the team subdomain) and `ACCESS_AUD` (the [application audience tag](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/authorization-cookie/application-token/)) in `wrangler.jsonc`. Both are public identifiers. Never put a login token or API key in the file.

After deployment, verify that a signed-out visit to `/stats` requires sign-in and that your login opens the dashboard. Missing configuration or an invalid token returns 403 from the Worker. No dashboard data is included in the static build.

## Deploying to Cloudflare

From an up-to-date checkout of `main`, run `bun install --frozen-lockfile` and then `bun wrangler deploy`. Wrangler runs the Astro build before uploading `dist/`, so a previous build cannot be published by mistake. Use `bun wrangler deploy --dry-run` to check the build without publishing.

## Publishing a post

Add `src/posts/<slug>.md` with a title, description and quoted publication date in `YYYY-MM-DD` format. Use a second-level heading for each section and third-level headings for the outline. Keep the filename stable. If a heading changes, map its new generated ID to the original public ID in `anchors`.

Each build generates the reader, Markdown, JSON-LD, RSS, JSON Feed, social images and sitemap from that source. Put article drawings in `public/writing/`. A standalone image with a title gets a visible caption.

Set `downloads: [epub, pdf]` to offer both editions. The build creates EPUB automatically. After editing a post that offers PDF, run `bun run pdf` and review the new file in `public/blog/<slug>/article.pdf` before publishing. Keeping the PDF in the project lets the hosting build run without a browser.

## Updating the site

- `src/content/experience.ts` supplies work history for About and CV. Keep the public CV free of phone numbers. When updating `public/cv.pdf`, check the visible contact details and embedded links against `src/constants/me.ts`.
- `src/content/places.ts` describes the eight cover photographs. `src/content/series.ts` describes the other albums. Keep each frame ID stable so shared photo links keep working.
- `src/constants/me.ts` supplies profile links and author metadata. The reading view shows only the publication date and reading time below the headline.
