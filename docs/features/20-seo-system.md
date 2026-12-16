# F20. SEO and Public Pages

Status: built, not deployed. Tracking pixels for Google Ads and Facebook Ads are not part of this step.

## Why

Ktask is a single-page app: a crawler that does not run scripts got an empty shell for every path, `/robots.txt` and `/sitemap.xml` answered with that shell, and unknown paths answered `200`. Ad systems and search engines judge the page an ad points at, so the public pages must carry real content in the HTML.

## What was built

| Piece | Where |
|-------|-------|
| Head tags: title, description, canonical, Open Graph, Twitter, robots, JSON-LD | `app/src/seo/` (`head.ts` builds them, `seo.tsx` keeps the client head in step, `json-ld.ts` has the schemas) |
| Public pages: pricing, three keyword landing pages, blog, terms, privacy | `app/src/features/marketing/` |
| Landing page head tags | `app/src/seo/home-meta.ts` |
| Public routes | `app/src/app/public-routes.tsx` (route-level `lazy`, so the prerender can wait for them) |
| Prerender, sitemap, robots, web server route list | `app/scripts/prerender.mjs`, server entry `app/src/entry-server.tsx` |
| Web server | `deploy/nginx.conf`, `deploy/security-headers.inc`, generated `app-routes.inc` |

## How a build works

`npm run build` in `app/` runs: typecheck, the client build, a server build of `entry-server.tsx` into `dist-ssr/`, then `scripts/prerender.mjs`. The script:

1. Keeps the client shell as `dist/app.html`, with `noindex`. Every app path falls back to it.
2. Renders each page of `allPublicPages()` to `dist/<path>/index.html`, with its own head tags and body. `/` becomes `dist/index.html`.
3. Writes `dist/sitemap.xml` and `dist/robots.txt`.
4. Writes `dist-ssr/app-routes.inc`, the list of paths the app shell owns, taken from the router. The Dockerfile copies it into the web image, so a new app route needs no nginx edit.

The client renders over the prerendered HTML with `createRoot`, not `hydrateRoot`, so a mismatch can never break the page. Before the first render `main.tsx` loads the matched route and its i18n namespaces, so the page stays on screen instead of a spinner.

Crawl rules the web server enforces:

| Path | Answer |
|------|--------|
| Prerendered public page | `200`, indexable |
| App path (`/dashboard`, `/projects/...`, `/login`, `/register`...) | `200`, the shell, `X-Robots-Tag: noindex` |
| Anything else | `404`, still carrying the shell so the app shows its not-found page |

`robots.txt` lists the app paths as disallowed, except `/login` and `/register`, which stay crawlable (and `noindex`) so an ad can point at them. `AdsBot-Google` and Facebook's crawlers get the whole site.

## Environment

`VITE_SITE_URL` sets the origin used in canonical URLs, Open Graph, JSON-LD and the sitemap. It defaults to `https://tasks.kwork.io.vn`. It is read at build time.

## Adding a page

- **Keyword landing page**: add an entry to `SOLUTIONS` in `content/solutions.ts`. The route, the head tags, the sitemap row and the footer link follow.
- **Blog post**: add `content/posts/<slug>.md` with a front matter header (`title`, `description`, `date`, optional `updated`). The slug is the file name.
- **A new kind of page**: add a route in `public-routes.tsx`, its component in `marketing/routes.tsx`, its meta in `content/page-meta.ts`, and list it in `allPublicPages()`. Add its first path segment to `PUBLIC_SEGMENTS`.

Marketing copy is Vietnamese only and lives in content files, not in the i18n locales: it is content, not interface text.

## Before sending ad traffic

- **Confirm the prices** in `content/pricing.ts`. The billing doc marks the seed prices as placeholders, and the file mirrors them. Misstated prices fail ad review.
- **Have the legal pages reviewed** (`content/legal.ts`) and add the operator's legal name, address and contact email. Google and Meta check for a privacy policy and contact details.
- Point ads at prerendered pages (`/`, `/giai-phap/...`, `/bang-gia`). Facebook's crawler does not run scripts, so `/register` is not a good ad destination.
- Check in the real tools: Google Search Console (submit `/sitemap.xml`, inspect a URL), the Rich Results Test, and Meta's Sharing Debugger for the preview image.

## Not done

- Tracking: GA4, Google Ads, Meta Pixel, Meta Conversions API, Consent Mode and a cookie banner. When added, update `content/legal.ts`: the privacy policy now says no advertising cookies are used.
- Account data export and deletion are not features of the app, so the legal pages ask users to contact the operator.
- English versions of the public pages, and `hreflang`.
- Tests and a browser check of the new pages were not run.
