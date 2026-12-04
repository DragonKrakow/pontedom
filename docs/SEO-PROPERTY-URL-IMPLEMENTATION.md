# Ponte Dom property URLs — review branch

Approved candidate route pattern (same stable MongoDB ID in all languages):

- PL: `/oferty/<MongoDB-ID>/`
- EN: `/en/properties/<MongoDB-ID>/`
- IT: `/it/immobili/<MongoDB-ID>/`

This branch deliberately **does not deploy pages to production**. The generator creates actual HTML for GitHub Pages; it reads existing published records from the Render public API and **never modifies MongoDB**.

## Review and publishing

1. Review localized title and description manually in the Render admin panel.
2. Add the immutable ID to `config/seo-approved-listings.json`, e.g. `{"507f1f77bcf86cd799439011":["pl","en","it"]}`. Only enter languages with reviewed, complete content; existing translated strings are NOT treated as automatically approved.
3. Run the manually triggered **Property SEO preview** GitHub Action (or run `node scripts/build-property-pages.mjs --out preview` locally).
4. Inspect the downloadable preview artifact. It contains the per-language `index.html` files, `seo-listings.json`, and `property-sitemap.xml`. Confirm canonical/hreflang, contents and photos.
5. On explicit final launch approval, copy the generated pages and manifest to the frontend repo, review the diff, merge and deploy. Keep the existing root-site routing, DNS and Render admin/API intact. Do not copy a blank or partial export over live pages.
6. Once new pages return HTTP 200 on `pontedom.pl`, consider 301 redirects from legacy Render listing pages. Do NOT redirect before the destination is live.

Cards use a new same-domain URL only when `/seo-listings.json` confirms that the page exists and the requested language has been published; otherwise they continue linking to the current Render detail pages. This prevents broken links while the rollout is staged.

## Safety and caveats

- The API currently exposes localized strings but **does not track human translation approval**, so this workflow uses an explicit allowlist to prevent low-quality language pages from being indexed.
- Missing/unpublished records never get new HTML. A failed or empty API response aborts rather than deleting existing live pages.
- A sold/withdrawn property handling policy and legacy redirect plan still require review.
- GitHub Pages can serve static directories with `index.html`, but a correct 404 response depends on only publishing verified paths.
- Do not use page previews as evidence that production deployment or GSC indexing has succeeded.
