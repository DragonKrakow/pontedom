# Ponte Dom — Permanent property references and multilingual slug URLs

Implementation branch: `feature/seo-property-urls` (frontend) and matching backend branch.

## URL contract

The backend issues a unique, immutable public reference such as `PD-000123`. The real MongoDB `_id` remains the internal API key.

| Language | Example |
|---|---|
| Polish | `https://pontedom.pl/oferty/PD-000123-willa-z-basenem-toskania/` |
| English | `https://pontedom.pl/en/properties/PD-000123-villa-with-pool-tuscany/` |
| Italian | `https://pontedom.pl/it/immobili/PD-000123-villa-con-piscina-toscana/` |

The per-language slug is generated from the localized title **once**. Subsequent title edits must reuse the persisted slug registry, not change public URLs. This keeps backlinks and search ranking stable. If changing a published slug becomes necessary, explicitly manage a permanent redirect separately.

## Backend preparation (not deployed)

1. Review the backend feature branch. New listings automatically get a sequential reference from a MongoDB counter. `publicReference` is unique and immutable in the Listing schema.
2. Before exporting existing listings, run **once on the backend**: `node scripts/backfill-public-references.js` with `MONGODB_URI` configured. The script updates only listings lacking a reference, is rerunnable, and must be run during a controlled migration.
3. Ensure the backend branch is released and the public `/api/listings?lang=pl` response includes each property's `publicReference`. Do not merge the frontend redirect strategy first.

## Frontend staging and review

1. Confirm real titles and descriptions in the admin panel for each language. Automated translations do not count as reviewed.
2. In `config/seo-approved-listings.json`, allowlist each approved MongoDB ID and language: `{"507f1f77bcf86cd799439011":["pl","en","it"]}`. This is an example, not a real listing.
3. Keep the durable, reviewed `config/seo-property-paths.json` slug registry under version control. It starts as `{}`. For each export, copy the generated `seo-property-paths.json` back into that config file **before the next export**, preserving existing public slugs.
4. Trigger GitHub Actions → **Property SEO preview** in the feature branch, or run `node --test scripts/test-property-pages.mjs`, then `node scripts/build-property-pages.mjs --out property-preview`.
5. Download the preview artifact. It contains actual HTML pages, `seo-listings.json` (IDs mapped to ready localized URLs), `seo-property-paths.json`, and `property-sitemap.xml`. Check translations, photos, canonical and reciprocal hreflang, schema, page titles, accessibility, mobile design, and the published status of each property.
6. Only after launch approval, carefully publish the reviewed generated directories, manifest and sitemap into the GitHub Pages frontend and verify HTTP 200 on each URL. A missing manifest always falls back to existing Render details; it must never cause a broken link.

### Safety gates

- No automatic production writes or DNS changes in the preview workflow.
- No redirect from Render until the corresponding new URL returns a verified 200.
- No blank API response is allowed to silently erase previously published pages.
- A title change must not change the path; missing translations are omitted from language alternates and sitemap.
- Sold/withdrawn property removal rules and redirect history require an explicit policy before launch.
- Existing frontend map, view modes, language selector, forms and GA4 remain as before.
- First release should be manually approved and monitored in Search Console.
