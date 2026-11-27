# Forever Link technical SEO implementation

16 November 2026 · implementation and local validation · production deployment not performed

## Outcome

The Cloudflare Pages build now prerenders public marketing, policy and published product pages with native React Router. One freshly fetched, explicitly allowlisted public catalogue snapshot drives the page list, rendered catalogue content, product metadata, structured data and sitemap. The verified build contains **13 indexable URLs, including five published products**. Private flows continue using the React application shell, with noindex metadata and response headers.

The existing React Router application, Supabase backend, visual design, responsive artwork, local fonts, hero preloads, deferred homepage art, reduced-motion behavior, authentication and checkout architecture remain in place. No SEO dependency or backend change was introduced. Existing unrelated uncommitted work was preserved.

## Verified before and after

| Area | Before | Updated behavior |
| --- | --- | --- |
| Pages initial HTML | Archived client build contained a 3,622-byte loading shell and no H1 | Public documents contain route headings, useful body content, links and complete metadata before JavaScript; final homepage is about 73 KB |
| Product content | Client catalogue request required; static fallback list supplied titles | Fresh public snapshot supplies product HTML, title, description, real cover, price and schema; browser refresh updates content and route metadata together |
| Metadata | Mostly title/description; missing canonical and comprehensive social tags | Unique public titles/descriptions, production canonical URLs, Open Graph, Twitter cards, site/language identity and explicit indexing policy |
| Structured data | No product JSON-LD | Organization/WebSite on home; Product and real priced Offers on detail pages; breadcrumbs on other public pages |
| Sitemap / robots | Absent in source and old client build | Generated sitemap contains only canonical public pages and current published product slugs; robots references it |
| Unknown public URLs | SPA fallback could serve HTTP 200 | Local Pages preview returns HTTP 404 with noindex; ordinary SSR and client catalogue navigation also reject unknown product slugs |
| Private pages | Existing route noindex tags; generic shared fallback | Scoped account/admin/auth/personalise rewrites, noindex fallback and X-Robots-Tag headers; requested URLs and callback query remain intact |
| Store semantics | Store heading H2 and product cards H3 | Standalone store has one H1 and H2 product headings; homepage retains H2/H3 hierarchy and styling |
| Product description | Long description truncated in React output | Full explanation remains in initial HTML; two-line visual summary and Read more interaction retained |
| Packaging | Required SPA shell and generated global rewrite; omitted XML/data support | Includes prerendered HTML, loader .data, XML, robots, scoped routing, headers and 404; rejects global fallback and excludes loading preview |

The existing `/how-it-works` route redirects to `/#discover`. That behavior is retained as an HTTP redirect on Pages, and the alias is omitted from the sitemap. Canonical URLs consistently use `https://foreverlink.online`, omit irrelevant queries/fragments, and omit trailing slashes except for `/`. Real application query parameters and hashes remain available to the app.

## Catalogue and structured data

The build reads only the existing unauthenticated public catalogue endpoint, using the existing public publishable key. Unknown fields, unpublished products and private information are excluded from the snapshot. Slugs must be unique, valid public URL segments. A catalogue fetch/validation failure stops the build before a new release is produced; the obsolete hardcoded catalogue is never substituted.

Products use their actual title, description, cover URL and currency. Known nonnegative integer minor-unit prices produce Offers; free products correctly use 0.00. Unknown prices produce no Offer. No stock status, discounts, dates, ratings, reviews, business address or other unsupported claims were invented. Native React Router JSON-LD serialization escapes HTML-significant characters. Regression checks parse emitted JSON-LD and check product/visible-price correspondence. These local checks do not replace Google's hosted Rich Results Test or establish rich-result eligibility.

Browser regression tests cover products added after a build, unpublished fixtures, removal of an existing product, updated prices, and API outages. New products receive their real metadata on client navigation. An unavailable API leaves existing prerendered content readable; checkout controls remain guarded by the existing availability checks.

## Important files

- `app/lib/seo.ts`: shared canonical, social/indexing metadata and schema helpers.
- `app/lib/catalog.server.ts`, `app/root.tsx`, `app/lib/useCatalog.ts`: snapshot-backed initial catalogue data, browser refresh, route metadata synchronization and error handling.
- `app/routes/home.tsx`, `gifts.tsx`, `gift-detail.tsx`, `custom.tsx`, `about.tsx`, `help.tsx`, `legal.tsx`: page-specific metadata and schema.
- `app/components/Storefront.tsx` and its stylesheet: heading hierarchy and first-row standalone-store image loading; homepage store images stay lazy.
- `app/components/GiftDetail.tsx` and its stylesheet: complete description HTML and stable visual summary.
- `react-router.config.ts`, `scripts/build-pages.mjs`: fresh snapshot, explicit native prerendering, static clean URLs, sitemap, robots, headers, redirects and 404 generation.
- `scripts/package-website.mjs`: public-only package retaining HTML, loader data and SEO resources.
- `package.json`, `playwright.config.ts`, `playwright.seo.config.ts`: separate production SEO and existing development test entry points.
- `tests/seo-build.test.mjs`, `seo-catalog.test.mjs`, `seo-metadata.test.ts`, `seo-pages.spec.ts`: artifact, HTTP, catalogue lifecycle, metadata and browser regression coverage.
- Existing `tests/custom-request.spec.ts` and `tests/product-cover.spec.ts`: expected page titles updated for the new SEO titles; pre-existing edits retained.
- `docs/superpowers/plans/2026-11-16-seo.md`: implementation scope and approach.

The snapshot `.cache/seo-catalog.json` and generated build output are ignored build artifacts. They are not source files to commit. Generated robots/sitemap/routing files live in `build/client`, so the actual Pages build and upload package always share the same route set.

## Validation

- `npm run typecheck`: **passed**.
- `npm run build:pages`: **passed**, fetching five current published products and prerendering 13 public URLs.
- `npm run package:website -- /tmp/foreverlink-seo-package-final --skip-build`: **passed**, producing 185 public files plus ZIP and hash manifest.
- `SEO_PACKAGE_DIR=/tmp/foreverlink-seo-package-final SEO_BASE_URL=http://127.0.0.1:8788 npm run test:seo`: **13 passed, 0 failed, 0 skipped**. Includes actual Pages HTTP responses for all public policy/marketing pages, a product, private routes, callback query preservation, the legacy redirect and genuine unknown-page 404s.
- `npm run test:seo:browser` against the final package in local Wrangler Pages: **14 passed**, desktop and mobile. Includes JavaScript-disabled public content, hydration, catalogue → detail → personalisation, current metadata/price/schema, new/unpublished/removed products, outage fallback, private headers, hydrated legal pages, canonical variants and responsive overflow.
- Focused existing custom-request and product-cover/preview regression selection: **12 passed**, desktop and mobile. Covers guest/auth gates, terms acceptance, save/handoff persistence, failure retry, keyboard/narrow modal behavior and preview tabs.
- Focused diff whitespace check and read-only implementation review: passed; no remaining actionable issue identified in the changed SEO paths.

The initial artifact tests failed for the absent sitemap/fallback as expected. Integration checks then exposed Cloudflare redirects caused by `.html` rewrite targets. Rewrites now target clean internal URLs; final HTTP/browser tests verify that private and policy URLs stay intact. All reported final tests used the corrected build/package.

Browser plugin/skill was not available; validation used the existing Playwright installation and local Chromium. Screenshots are in `/tmp/foreverlink-seo-screenshots`. The entire frontend/backend suite was not run; no real payment, auth-code exchange, notification, delivery or production mutation was performed.

## Performance evidence and limits

Existing performance work in `docs/PERFORMANCE-REPORT.md` was reviewed before editing. Hero image/font preloads, WebP assets/dimensions, deferred chapter artwork, local fonts, animation and reduced-motion behavior were preserved. The concrete store loading fix makes its first two covers eager and gives the first high fetch priority; homepage below-fold covers stay lazy.

Lighthouse 13.6.0 with Chromium 156, default simulated mobile throttling, local Pages previews, one cold run per page/build:

| Page | Archived SPA score → updated score | Archived LCP → updated LCP | Updated CLS | Updated TBT |
| --- | --- | --- | --- | --- |
| Home | 58 → 84 | 4.76s → 4.40s | 0.0125 | 0ms |
| Gifts, final cover-priority check | 86 → 82 | 4.22s → 4.94s | <0.001 | 0ms |
| Custom | 84 → 89 | 4.60s → 3.77s | <0.001 | 0ms |

The archived build's source commit is unverified, and catalogue/review API requests from the localhost preview returned HTTP 403 in both versions. The new store still displays its prerendered products while the archived store can display an API error, so that comparison uses different content. Some local browser workload overlapped earlier diagnostics. These results are diagnostic observations, not controlled causal improvement claims or field Core Web Vitals results. No Lighthouse runtime error was reported.

The final store run confirms all three LCP discovery checks: initial-HTML discovery, eager loading and high priority. It showed **no measured LCP speedup** over the interim run. **Mobile LCP remains above 2.5 seconds on all three measured pages.** INP requires representative real interactions/field monitoring; TBT is not an INP measurement. Reports and methodology are in `/tmp/foreverlink-seo-performance/summary.json` and adjacent Lighthouse JSON files.

## Deployment and ongoing operation

1. Keep the existing Cloudflare Pages site/domain. Use **`npm run build:pages`**, output directory **`build/client`**. Direct `FL_PAGES_BUILD=1 react-router build` is intentionally rejected without a fresh build snapshot stamp.
2. Keep the existing public `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY` and optional `VITE_WHATSAPP_BUSINESS_NUMBER` settings. No service-role key, new secret, database migration, backend release, SSR Worker or DNS change is required.
3. For a reviewed direct-upload artifact, use `npm run package:website -- <new-output-directory>`. Its default path builds fresh; `--skip-build` is appropriate only after a verified current Pages build.
4. Deploy the **whole** generated directory/archive, including `_redirects`, `_headers`, `.data`, sitemap and 404. Do not restore a global `/* /index.html 200` rewrite. Static HTML is flattened to align with Pages clean URLs, and legacy policy filenames use exact internal rewrites.
5. Rebuild and deploy after publishing, editing, unpublishing, deleting or renaming catalogue products. Static initial HTML, sitemap and HTTP statuses update only with that release. A newly published product can work through client navigation before release, but its new direct URL returns 404 until rebuilt. An old deployed product document can retain its old HTML/200 until rebuilt; browser refresh removes it from the interactive catalogue. A future requirement for immediate initial-HTML freshness would warrant a scoped edge renderer or an explicitly authorized publication-triggered build workflow.
6. After an authorized deployment, verify live status/headers and sitemap, submit the sitemap in Google Search Console, inspect representative product URLs and run Google's hosted rich-result checks. Monitor real mobile LCP/INP/CLS and catalogue freshness. No production deployment, Search Console, DNS or account settings were changed here.

Native rendering and routing choices follow the official [React Router prerendering documentation](https://reactrouter.com/how-to/pre-rendering), [Cloudflare Pages serving behavior](https://developers.cloudflare.com/pages/configuration/serving-pages/) and [redirect rules](https://developers.cloudflare.com/pages/configuration/redirects/). Schema choices were checked against [Google's Product snippet requirements](https://developers.google.com/search/docs/appearance/structured-data/product-snippet).

## Readiness assessment

The local package has a verified technical SEO foundation: public HTML can be crawled without JavaScript; canonical metadata, sitemap, schema, private indexing controls and genuine static 404s are present and tested. Release review should include the existing unrelated working-tree changes because this package was built from the current workspace. Remaining operational work is an authorized deployment, catalogue rebuild discipline, external search validation and real performance monitoring. Mobile LCP still needs further work. No indexing, rich-result, traffic or ranking outcome is guaranteed.

## Git handoff validation

The requested Git commit contains only the SEO changes. Pre-existing loading UI, legal-copy edits and other unrelated local changes remain outside the commit. An isolated HEAD-plus-SEO snapshot passed a fresh typecheck, a fresh public-catalogue Pages build, and 11 artifact/catalogue/metadata tests. The two optional packaging/HTTP checks were not rerun against that isolated snapshot. The earlier 13 SEO, 14 production-browser and 12 existing-flow results above describe the full working-tree package tested during implementation.
