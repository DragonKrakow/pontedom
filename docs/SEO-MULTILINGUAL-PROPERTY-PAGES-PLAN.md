# Ponte Dom — SEO-friendly property pages and multilingual publishing plan

**Status: PLANNING ONLY — NOT APPROVED FOR IMPLEMENTATION**  
**Prepared:** 2 December 2026  
**Approval required:** Stefano (SEO/GEO) and Dragan (technical owner)  
**Live site:** https://pontedom.pl/  
**Frontend repository:** https://github.com/DragonKrakow/pontedom  
**Backend repository:** https://github.com/DragonKrakow/pontedom-beckend  
**Backend hosting:** Render, using MongoDB for listings and Cloudinary for photos  
**SEO monitoring:** https://github.com/DragonKrakow/seo-pontedom

> **DO NOT IMPLEMENT OR DEPLOY until Stefano explicitly approves the URLs, language strategy, content requirements and rollout.**
>
> This document is a proposal, not a feature launch. It does not change any active workflows, backend routes, listing data, navigation, GitHub Pages settings, sitemap, DNS, or Render configuration.

## 1. Why change the current approach?

**Current implementation verified in source code (2 December 2026):**

- The main `pontedom.pl` website is a static GitHub Pages frontend.
- It fetches published listings dynamically from `https://adriatica-backend.onrender.com/api/listings?lang=...`.
- The listing's existing MongoDB `_id` already acts as a stable identifier, and the backend has localized title/description fields for `pl`, `en`, and `it`.
- Currently, the frontend's listing cards resolve to `https://adriatica-backend.onrender.com/listings/<id>?lang=<language>` unless an external/detail URL is provided.
- The frontend includes an in-page property detail view, but the normal card click follows a link to Render.
- GitHub Pages has `/`, `/en/` and `/it/` landing-page routes. Language switching and translations currently involve client-side JavaScript.
- The backend auto-translation can fail or remain incomplete; not every record necessarily has reviewed text in all three languages.

**SEO concern:** The problem is **not that Render is inherently bad for SEO**. Render can serve indexable HTML. The problem is splitting the public property experience across `pontedom.pl` and an infrastructure subdomain, plus depending on client-side fetching for main listings. It is preferable to give every property a directly accessible, indexable, stable URL on the public Ponte Dom domain.

## 2. Target architecture (proposed)

```text
Admin enters or edits a listing on Render
                  |
                  v
MongoDB listing (single source of truth)
  - immutable ID
  - price, images, facts, published state
  - reviewed localized title and description: PL / EN / IT
                  |
                  v
Read-only publishing/export process
                  |
          builds three HTML pages
                  |
        https://pontedom.pl/
            |      |      |
           PL     EN     IT
                  |
          sitemap + hreflang
                  |
       GitHub Pages serves HTML
```

- **Render:** remains admin/API and authoritative store for listings.
- **MongoDB:** remains authoritative for property records; no second data-entry system.
- **Cloudinary:** remains the image host.
- **GitHub Pages:** serves search-engine-friendly property pages and the existing designed frontend.
- **Publishing:** a controlled export/build job only after the record is approved and translations are ready.
- **No redirect to Render for regular public listing visits.** Existing Render URLs can eventually redirect **to** their corresponding main-domain property URL, if feasible and only after migration validation.

## 3. Stable ID and proposed URL pattern

Each record already has a MongoDB ObjectId. Reuse it as the **immutable listing identity**, unless there is a specific business need for a friendlier public reference number.

**Illustrative only (not real listing):** `507f1f77bcf86cd799439011`

| Language | Proposed permanent property URL |
| --- | --- |
| Polish | `https://pontedom.pl/oferty/507f1f77bcf86cd799439011/` |
| English | `https://pontedom.pl/en/properties/507f1f77bcf86cd799439011/` |
| Italian | `https://pontedom.pl/it/immobili/507f1f77bcf86cd799439011/` |

The immutable ID means title edits, translations, or address formatting **will not change the URL**. We can optionally display a shorter human-readable reference such as `PD-000123`, but it must be assigned once, persist in MongoDB, and be unique; it must not be derived from the current number of listings or generated in the browser.

**Stefano to approve:** Should public URLs use this stable-ID-only pattern or a short ID plus language-specific descriptive slug? Both require permanent redirect/canonical policies; the ID-only pattern is simpler and safer for a first implementation.

## 4. SEO and page requirements

Each published, indexable listing page must return actual HTML without waiting for JavaScript to fetch the listing:

- HTTP 200 on the final `pontedom.pl` URL.
- One localized `<html lang>`, title, meta description, H1, body text and page content.
- A self-referencing `<link rel="canonical">` per language **when it is truly an independent translated page**.
- Reciprocal `hreflang="pl"`, `en`, `it` among actually available, indexable language variants; optional `x-default` if appropriate.
- Photos, accessible alt text, price/currency, size, bedrooms/bathrooms and location when those values have been verified.
- Appropriate, truthful schema.org structured data (e.g. `RealEstateListing` plus relevant details) validated against actual displayed facts; do not assume eligibility for Google rich results.
- Stable internal links from listing cards and the map to the new on-domain detail pages.
- A listings sitemap containing only public, canonical, indexable language pages. Maintain a suitable root sitemap/sitemap index with the homepage and language landing pages as well.
- Correct sharing metadata (Open Graph title, description and image).
- Consistent behavior for no-longer-published, sold and deleted properties, agreed in advance.
- Preserve the existing website's design, navigation, filters, map, analytics, translation behavior and accessibility.

**Important:** Do **not** make a Polish-only page indexable as an English or Italian page by simply changing `lang` and adding `hreflang`. Missing or machine-translated text must be checked before being published as distinct, indexable language content.

## 5. Publishing choices to approve

**Option A — GitHub Actions static export (recommended for the current GitHub Pages setup):**

1. A scheduled or manually triggered **read-only** job calls the backend public listing API.
2. It builds static HTML files in Polish, English and Italian from the latest published records.
3. It validates IDs, translations, titles, canonical URLs, hreflang and sitemap structure.
4. It proposes a pull request or commits generated files through an explicitly approved publication workflow.
5. GitHub Pages deploys the reviewed files.

Benefits: works with existing GitHub Pages, no second public backend domain, no Render runtime required to display previously published property pages. Tradeoff: content is updated after the export job rather than instantly. First launch should use **manual approval** before enabling any automatic publishing.

**Option B — Reverse proxy / dynamic serving on the same domain:**

Use a hosting platform with a proper router/reverse proxy so `pontedom.pl` property paths can be served dynamically by Render while the domain remains consistent. This requires reworking hosting/DNS/routing and may complicate the otherwise static site. Review only if immediate real-time publication is essential.

**Decision:** Prefer A initially, subject to Stefano's approval and a realistic publishing cadence. Do not configure redirects, proxying, or DNS now.

## 6. Translation, ownership and quality assurance

- Keep `localizedTitle`, `localizedDescription` and `localizedAddress` in the existing listing model.
- Polish, English and Italian versions refer to the **same property ID and factual attributes**.
- Use auto-translation as a draft aid, not unquestioned production SEO copy.
- Add an approval state for translations or a publishing readiness check before declaring all three versions indexable.
- If a language is not ready, defer that page's publication/indexing and omit it from the sitemap and hreflang set. Do not invent text or claim the translation is verified.
- Preserve existing photos and price/currency data from MongoDB; do not manually copy listings into the static repo.
- Prevent accidental publication of draft/unpublished records.

## 7. Migration and redirect strategy

This is **not a blanket instruction to redirect all Render pages now**.

1. Audit how existing listing URLs are linked/shared/indexed, including `/listings/<id>?lang=...` on Render.
2. Build three-language static **staging** pages for a few approved sample listings.
3. Verify their HTML, canonical, hreflang, schema, page content, responsive design and images.
4. Change only a small test cohort of frontend listing cards to link to the new pages.
5. After stakeholder approval, switch all cards and sitemap references.
6. Only then consider 301 redirects from old public Render listing URLs to the equivalent new URL in the correct language. Ensure admin/API routes remain unchanged.
7. Monitor 404s, indexation, sitemap discovery and Search Console after the cutover.

**Avoid:** Redirect chains, redirecting different language variants to a single generic homepage, blocking legitimate Google crawlers, and pointing canonical tags to pages that do not exist.

## 8. Proposed phased implementation (after approval)

| Phase | Deliverable | Owner | Acceptance criteria |
| --- | --- | --- | --- |
| 0. SEO sign-off | Approve URL pattern, indexing/translation rules, sitemap and redirects | Stefano + Dragan | Written approval in GitHub |
| 1. Backend contract | Verify permanent ID, published state, localization, and export-compatible API | Dragan | No existing admin/API regressions |
| 2. Staging generator | Three static HTML variants per approved listing, truthful metadata/schema | Dragan | Test pages render without JS; all links resolve |
| 3. Frontend integration | Property cards/map link to same-domain pages; design and i18n preserved | Dragan | Existing filters, view modes, map and language toggles pass tests |
| 4. SEO validation | Canonical/hreflang, language QA, sitemap, robots, 404/410/301 behavior | Stefano + Dragan | Crawl checks and reviewed translations pass |
| 5. Controlled launch | Merge/deploy after approval, monitor GSC/logs | Dragan + Stefano | Zero critical regressions; no missing/sold properties mishandled |
| 6. Automation | Choose approved publish frequency/trigger after first safe launch | Dragan | Repeatable releases, rollback and error alerting |

## 9. Rollback and operational safeguards

- Keep a complete backup of the current frontend branch and Render backend behavior.
- Do not let a failed/empty API response delete already published property pages.
- Do not let a partial translation be quietly marked as approved or indexed.
- Use a separate feature branch/PR for implementation, reviewed before merge.
- Back out frontend links to the stable existing route if the new pages malfunction.
- Keep old URLs resolving or redirecting appropriately after launch; do not strand external links.
- Check privacy: never expose unpublished properties, agent/customer contact data, internal admin notes, private documents or unpublished photos.

## 10. Decision checklist for Stefano

- [ ] Approve the concept: Render handles administration; `pontedom.pl` displays public listing pages.
- [ ] Approve stable public URL structure in PL, EN and IT.
- [ ] Decide whether descriptive slugs are needed or stable IDs alone are acceptable.
- [ ] Define minimum translation quality and language-page publication rules.
- [ ] Agree on SEO title/meta-description and copy standards for listings.
- [ ] Agree on structured data types and validation.
- [ ] Decide whether pages of sold/withdrawn properties remain available or become 404/410 (case-by-case policy).
- [ ] Approve sitemap and redirect migration order.
- [ ] Choose first staging listings and release acceptance criteria.
- [ ] Approve when any **code implementation** may begin; approve the separate **go-live** later.

## 11. What will NOT change before approval

- Live `pontedom.pl` frontend.
- Render deployment, routes, authentication or listing management.
- MongoDB listing records and permanent IDs.
- GitHub Pages deployment settings, `CNAME`, DNS or domain.
- Existing `/en/` and `/it/` behavior.
- `robots.txt`, sitemap, hreflang, redirects, Analytics tag or frontend navigation.
- Automatic publishing workflows.

**Next step:** Review this planning document with Stefano. When both stakeholders approve, implement on a separate feature branch and test using staged or preview pages before any live merge.
