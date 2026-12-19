# AIF-22 – Italian agency landing and Stripe test checkout

## Scope and URLs

- Campaign page after deployment: https://pontedom.pl/it/agenzie/
- Test checkout: https://pontedom.pl/it/agenzie/iscrizione/
- Backend: DragonKrakow/pontedom-beckend, existing Render service.
- Source: Stefano's `Ponte_Dom_Landing_Agenzie_con_Video.html` from Jira AIF-22. Original Italian offer, sections, illustrations and price terms retained.
- First section contains the actual FIMAA presentation; native MP4 playback, Italian WebVTT subtitles and a poster extracted from the supplied video. Full duration ~4:26, converted from 1920×1080 (116.5 MB) to 960×540 (11.8 MB) to suit a static web page and repository upload limits. No cuts.
- Every subscription CTA goes to the dedicated checkout page, not the mock modal. Footer link translated PL/EN/IT; the buyer pages, map, listings and property URL logic are otherwise unchanged. Checkout is noindex, canonical Italian landing is separate.
- Pricing: €200/month + €200 once for registration, €400 before tax initially; €2,600 minimum first-year net commitment. Stripe calculates applicable tax according to configured Stripe Tax settings. The 12-month commitment is displayed, not enforced via Stripe's cancellation settings yet.
- Test checkout collects agency business and contact names, email, phone, billing address, VAT ID where supported, optional business website and card on Stripe-hosted checkout. Details and subscriptions are stored in the Stripe test dashboard, not copied into MongoDB/Supabase. No real payment and no agency activation. No personal data in checkout URLs.

## Configuration and release order

1. Review both PRs. Merge backend first, then confirm normal listings/admin operation. The checkout route is disabled by default.
2. Follow the backend's `docs/AIF-22-STRIPE-TEST-CHECKOUT.md` to configure the Stripe sandbox and Render variables. Do not enter real card or agency details. No secrets in Git or chat.
3. Deploy frontend only after backend is ready, then test the two URLs above. If deployed before configuration, CTA leads to an honest disabled checkout screen.
4. Verify the video plays and subtitles can be switched on/off on iOS Safari, Android Chrome and desktop Chrome/Firefox. Verify both logo assets and all six CTAs, FAQ and anchors; widths 320/390/768/1024/1440. Check the PL/EN/IT buyer footer link and that buyer listing/map functionality is unchanged.
5. Check browser network on production origin, successful test card, cancelled and declined card, server-side payment status and Stripe Dashboard records. The test checkout is not a production payment flow.
6. Before public FIMAA mailing, finalize VAT configuration, contractual terms and privacy/legal notices; confirm the 12-month minimum cancellation/billing policy with Stefano; implement production webhook/agency provisioning and manual payment/activation reconciliation, agree whether bank transfer remains offered, and perform approved live-release work. Never use live keys with this implementation.
7. Only then substitute the final landing URL for Stefano's FIMAA email placeholder. Do not send the email or imply launch readiness yet.

## Verification performed locally

- `node --test scripts/test-agency-landing.mjs`: 8 passed (including mocked browser-side consent, disabled state, cancellation, trusted checkout redirect, and server-verified payment status).
- `node scripts/verify-i18n.mjs`: passed existing language routing/contract checks.
- `node scripts/test-property-pages.mjs`: 3 passed.
- Native MP4 decoded end-to-end using FFmpeg with no errors; verified length, video/audio streams and subtitle extraction; media blob SHA compared to Git hash.
- Full visual/browser testing was attempted but unavailable because the execution environment lacked a working Chromium binary. Mobile/desktop playback, real Stripe sandbox and deployed URL remain release checks.

Jira: https://greatgifts.atlassian.net/browse/AIF-22
