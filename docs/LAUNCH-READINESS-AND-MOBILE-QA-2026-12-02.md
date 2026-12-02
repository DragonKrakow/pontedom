# Ponte Dom — Launch readiness, test evidence and release checklist

**Assessment date:** 2 December 2026  
**Status:** **NOT READY FOR PUBLIC MOBILE-STORE LAUNCH**; safe to continue private testing.  
**Approval gate:** Dragan (engineering/operations) **and** Stefano (SEO/GEO/content).  
**Scope:** Live website, Render listing/admin backend, Android debug APK, iOS WKWebView app, three-language publishing and SEO.  
**This is a test/readiness document only. No live feature deployment, Play Store release, TestFlight release or App Store submission is authorized by this report.**

## Executive summary

We verified GitHub source and actual recent GitHub Actions outcomes across four repositories. Both mobile platforms build in CI, but those are **compilation and source-level checks**, not device acceptance tests. The apps currently do **not** share the same public content source: Android embeds `pontedom.pl`, whereas iOS embeds `thebestjob.github.io/app-pontedom/` and loads a repository `listings.json` snapshot. The iOS demo listing snapshot contains 31 entries in the version inspected; its refresh is not a continuous synchronized live API feed.

The live site still routes dynamic listing detail links to Render. The planned canonical, indexable three-language property URLs are **only a plan**, not implemented. Both `en/index.html` and `it/index.html` on the website are currently `noindex` forwarding stubs. **Do not remove their noindex directives without first providing independently localized, crawlable HTML.**

### Source repositories

| Component | Repository | Release state |
| --- | --- | --- |
| Public site / GitHub Pages | [DragonKrakow/pontedom](https://github.com/DragonKrakow/pontedom) | Current website deployed; changes need review |
| Render / MongoDB admin and API | [DragonKrakow/pontedom-beckend](https://github.com/DragonKrakow/pontedom-beckend) | Existing production backend; no deployment change authorized |
| Android demo | [TheBestJob/pontedom-app](https://github.com/TheBestJob/pontedom-app) | Debug APK, not a Play Store release |
| iOS application | [TheBestJob/app-pontedom](https://github.com/TheBestJob/app-pontedom) | SwiftUI/WKWebView app; unsigned simulator-target build |
| SEO command center | [DragonKrakow/seo-pontedom](https://github.com/DragonKrakow/seo-pontedom) | Read-only SEO monitoring |
| Property URL migration plan | [SEO multilingual property pages plan](SEO-MULTILINGUAL-PROPERTY-PAGES-PLAN.md) | Proposal only; awaiting Stefano's approval |

## 1. Tests actually executed — reproducible evidence

| Check | Result | What it proves | Evidence |
| --- | --- | --- | --- |
| Android GitHub Actions unit/source smoke tests + APK build, feature branch | **PASS** | Android source readiness assertions and `gradle assembleDebug` completed | [2 Dec Android run #46832794239](https://github.com/TheBestJob/pontedom-app/actions/runs/46832794239) |
| iOS source tests + macOS simulator-target compile, feature branch | **PASS** | Offline WebKit config assertions and `xcodebuild` completed | [2 Dec iOS run #46833178884](https://github.com/TheBestJob/app-pontedom/actions/runs/46833178884) |
| iOS first new test iteration | **FAIL, THEN CORRECTED** | Initial test incorrectly expected live Render URL in iOS HTML; actual app uses `./listings.json`. Test corrected and next run passed. | [Failed run #46832938734](https://github.com/TheBestJob/app-pontedom/actions/runs/46832938734) |
| Existing iOS simulator-target compile on `main` | **PASS (historical)** | Existing iOS app compiled on 11 November | [Run #43089153231](https://github.com/TheBestJob/app-pontedom/actions/runs/43089153231) |
| Public GitHub Pages deployment | **PASS (workflow only)** | GitHub deployed the website at its last commit; not proof of browser/end-to-end health | [2 Dec pages run #46830812082](https://github.com/DragonKrakow/pontedom/actions/runs/46830812082) |
| Backend auth-session workflow | **PASS (historical)** | Relevant backend authentication tests completed 25 November | [Run #45724627929](https://github.com/DragonKrakow/pontedom-beckend/actions/runs/45724627929) |
| Current source-level site tests | **PROPOSED IN QA PR** | Node test program checks inline JavaScript syntax, translated labels, API contract, legacy Render links and SEO migration staging expectations | [QA script](../scripts/verify-launch-readiness.mjs) |
| Fresh physical Android taps, login, maps and submissions | **NOT TESTED** | Requires hands-on Android device/emulator acceptance suite | Manual tests below |
| Fresh physical iPhone taps, navigation and submissions | **NOT TESTED** | Requires iPhone simulator run with automated UI or physical iPhone testing | Manual tests below |
| Real-time HTTP availability and API/form response | **NOT VERIFIED** | Live endpoint checks from the available public inspection interface did not return reliable HTTP responses | Recheck independently before approval |

**CI success ≠ hands-on functionality.** Static checks make no claim that login, map pins, filters, payment (if applicable), or form submission actually work in production.

## 2. Important launch risks, ranked

| Priority | Risk | Reason | Required action |
| --- | --- | --- | --- |
| **P0** | Android and iOS are not showing guaranteed identical listings | Android loads live `pontedom.pl`; iOS loads separate GitHub Pages mobile demo with committed `listings.json` (observed 31 entries) | Decide single listing source and verify parity of IDs, titles, photos, published state, language and update timing |
| **P0** | International SEO landing pages not independently indexable | `en/index.html` and `it/index.html` are `noindex` redirect stubs | Approve real translated static pages and canonical/hreflang policy before changing `noindex` |
| **P0** | Public property details lead off `pontedom.pl` | Website currently builds links to `adriatica-backend.onrender.com/listings/<id>?lang=...` | Implement reviewed main-domain URL plan on staging; preserve old links during cutover |
| **P0** | Device E2E and inquiry delivery not verified | CI compiles wrappers, does not submit forms or test mobile rendering | Test both OSes with test inquiries and inspect destination inbox/notifications; use non-sensitive test data |
| **P1** | Inconsistent mobile URL handling | iOS WebKit shell opens external hosts in Safari; Android handles non-Ponte Dom hosts with external intents | Decide whether new property pages stay inside app or open an external browser; test the three languages |
| **P1** | Translation quality / pending translations | Localization can be generated by an external translation service and may be incomplete | Human-review PL/EN/IT per listing; never index incomplete language variants |
| **P1** | Mobile release deliverables incomplete | Android build is a debug APK; iOS build is unsigned simulator build | Production signing, app icons/assets, privacy disclosures, store listing, real-device tests, release channels |
| **P1** | Form and API dependency uptime | Mobile demos require network; Render and third-party forms may fail or rate-limit | Verify slow/fast network states, CORS, error messages, retry and monitoring |
| **P2** | App Store minimum functionality risk | iOS is mostly a WKWebView of an HTML experience | Review latest App Review Guidelines and add justified native benefits before submission |

## 3. Android acceptance checklist (manual)

Target: physical Android device and at least one API 24+ emulator, plus a recent Android version.

- [ ] Install the **feature-branch debug APK** from [Android run #46832794239](https://github.com/TheBestJob/pontedom-app/actions/runs/46832794239); do not distribute as a production release.
- [ ] Launch on Wi-Fi; confirm the correct branded homepage, fonts and navigation.
- [ ] Enable airplane mode, reload, record offline state; reconnect and recover.
- [ ] Browse all three site languages (PL/EN/IT), reload, and compare text with the web version.
- [ ] Open the listings list and test card/list/large variants, price and features filters, sorting and pagination where present.
- [ ] Open property gallery and map pins, verify location, price, coordinates and unique property ID match the backend.
- [ ] Open property detail; record whether it stays inside the WebView or launches the system browser (currently Render host is an external destination).
- [ ] Test back button, activity recreation/rotation, link handling, `tel:`/`mailto:`, browser fallback.
- [ ] Send a test inquiry with a dedicated test address and validate actual delivery without exposing private data.
- [ ] Test blocked/failed Render request, malformed listing, missing image and slow connectivity.
- [ ] Check Android permissions, network cleartext restrictions, accessibility labels and text scaling.

**Status on 2 December:** Checklist prepared, **not executed on a device**.

## 4. iOS acceptance checklist (manual + simulator)

Target: modern iPhone simulator and a physical iPhone with a current supported iOS version.

- [ ] Open [iOS CI run #46833178884](https://github.com/TheBestJob/app-pontedom/actions/runs/46833178884); confirm successful XcodeGen and simulator-target compile.
- [ ] Generate the project locally using `cd ios && xcodegen generate`; choose an iPhone simulator and press Run in Xcode.
- [ ] Verify first launch navigates to `https://thebestjob.github.io/app-pontedom/` and loads `./listings.json`.
- [ ] Confirm listing count and every displayed ID against current MongoDB/Render; document any stale or missing entries.
- [ ] Switch Polish, English and Italian; verify titles, descriptions, labels, character encoding, units and formats.
- [ ] Test Home, Listings, Map, Favorites, Inquiry and About tabs, filter controls, detail/gallery, favorite persistence.
- [ ] Test map markers and popup/details navigation; record behavior with no coordinates.
- [ ] Submit a safe test inquiry; verify backend/Formspree response and receipt.
- [ ] Test offline retry, app background/resume, back/forward navigation gestures, external Safari links and safe `mailto`/`tel`.
- [ ] Test iOS text size, VoiceOver hints, contrast, safe area and rotation.
- [ ] Compare intended main-domain property URLs in all three languages once the SEO migration is separately approved and deployed.
- [ ] Before release, configure Apple signing, unique bundle ID, App Store metadata, icons, privacy labels and TestFlight; review App Store rules.

**Status on 2 December:** Source/tests and simulator-target build **PASS**; actual interactive simulator execution and physical iPhone acceptance **NOT TESTED**.

## 5. Listing backend and admin acceptance checklist

- [ ] Confirm admin login via password/email/Google as intended; log out and session recovery.
- [ ] Create one clearly marked **draft test listing** and ensure it is not publicly visible.
- [ ] Validate unique immutable MongoDB `_id` and the same ID in PL/EN/IT.
- [ ] Add photos and floor plans; check successful storage and broken-image fallbacks.
- [ ] Save individual localized titles, descriptions and addresses; verify no overwrite of human-reviewed translations.
- [ ] Publish/unpublish after approval; verify frontend/app cache behavior and no private draft data leakage.
- [ ] Edit price/address/location; check changes propagate to public API and all intended clients.
- [ ] Test 404 for nonexistent/unpublished IDs; no cart/account/admin API data in public responses.
- [ ] Verify rate limits, CORS allowed origins, error handling and secrets are working without exposing credentials.
- [ ] Test staging-only property URL generation and 301 mappings after Stefano signs off; do not activate now.

## 6. Public website and SEO acceptance checklist

- [ ] Home PL and EN/IT language entrypoints deliver the intended status/HTML (do not assume current stubs are indexable).
- [ ] No major console JS errors on Chrome, Safari and Firefox; map and list views functional.
- [ ] Listings load from Render in all languages and each card opens the correct stable listing.
- [ ] Test mobile viewport sizes, pagination, images, map overlays and scroll.
- [ ] Verify GA4 and other integrations without changing IDs.
- [ ] Once approved, create stable public property pages under `pontedom.pl` with unique IDs.
- [ ] Check per-language `title`, meta description, heading, canonical, reciprocal `hreflang`, schema, sitemap and robots.
- [ ] Validate no language is indexed if translations are placeholders or fallback copies.
- [ ] Apply redirects from old Render detail links only after new property pages exist and pass QA.
- [ ] Check Search Console actual queries/indexing and inspect pages, not only AI audit predictions.
- [ ] Run Lighthouse/Core Web Vitals with measured values; no performance score is claimed in this report.

## 7. Recommended staged release sequence

**Stage 0 — Technical QA (now):** Validate source checks, builds and documentation on feature branches; keep `main` and production untouched.

**Stage 1 — Stakeholder approval:** Stefano signs off SEO URL plan, translation quality and language indexing strategy. Dragan signs off backend data contract, deployment, app source parity and safe rollback.

**Stage 2 — Private functional beta:** Build Android test APK and iOS TestFlight/simulator candidate from reviewed app branches; run manual cases and capture screenshots/logs.

**Stage 3 — Website/listing architecture:** Implement SEO-friendly static pages only on a separate staging feature branch and confirm matching content/IDs in both mobile clients. Prepare sitemap and redirects, with a reversible rollout.

**Stage 4 — Controlled website launch:** Merge reviewed frontend publishing and backend changes, if any; monitor 404 errors, API responses, i18n and Search Console.

**Stage 5 — App-store submissions:** Only after device acceptance, sign both production builds, complete policy and privacy reviews, and obtain explicit go-live approval.

## 8. Go / no-go decision record

| Gate | Decision as of 2 Dec 2026 |
| --- | --- |
| Android CI compilation | **GO for further private testing** |
| iOS CI compilation | **GO for further private testing** |
| Live full-stack workflow | **NO-GO / incomplete E2E proof** |
| Consistent Android/iOS listing catalog | **NO-GO until snapshot/live parity and update policy verified** |
| Three-language public property SEO | **NO-GO until Stefano approval and actual implementation** |
| Public mobile store launch | **NO-GO pending device tests, signing, privacy and store assets** |

### Required sign-offs

- [ ] **Dragan — engineering:** all critical mobile and backend cases pass; no P0 issues remain; rollback tested.
- [ ] **Stefano — SEO/GEO/content:** public listing URLs, translations, indexability, schema, redirects and content are approved.
- [ ] **Release owner:** confirms store listing assets, developer accounts, signing, privacy policy and business contact.
- [ ] **Final go-live:** explicit approval for each deployment; a passed build never authorizes publishing.

## 9. Repeatable testing and links

- **Android QA draft PR:** https://github.com/TheBestJob/pontedom-app/pull/1
- **iOS QA draft PR:** https://github.com/TheBestJob/app-pontedom/pull/2
- **Website source QA:** `node scripts/verify-i18n.mjs` and `node scripts/verify-launch-readiness.mjs` (from this QA branch, using Node 22).
- **Website QA workflow:** [launch-qa.yml](../.github/workflows/launch-qa.yml)
- **Android QA code:** https://github.com/TheBestJob/pontedom-app/blob/feature/mobile-test-readiness/tests/test_android_readiness.py
- **iOS QA code:** https://github.com/TheBestJob/app-pontedom/blob/feature/mobile-launch-qa/tests/test_ios_readiness.py
- **Pre-launch review:** open a new issue or comment on the associated PR with screenshots, repro steps and exact OS version.

### Manual test record template

| Date | Device / OS | Build SHA | Language | Test case | Result | Screenshot/log link | Tester |
| --- | --- | --- | --- | --- | --- | --- | --- |
| TBD | Android device / version | TBD | PL | New property view | NOT TESTED | — | — |
| TBD | Android device / version | TBD | EN | Inquiry | NOT TESTED | — | — |
| TBD | iPhone / iOS version | TBD | IT | Map and detail | NOT TESTED | — | — |

**Final principle:** A green GitHub Actions check is evidence of a build or source test only. Production readiness requires real public endpoint checks, human-tested interactions, and explicit release approval.
