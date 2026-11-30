# Development log

## 2026-11-30 — Added an accurate online-search regeneration timer

- Kept the online count tied to the number of found listings and displayed it beside a live countdown for the next fresh search.
- The timer distinguishes cached results, the 30-second cooldown, the five-search daily cap (reset at Alberta midnight), and the fixed global demonstrator allowance.
- Verified timer states with service tests and the cached browser flow; no Serper provider call was made.

## 2026-11-30 — Updated welcome copy and added audience preferences

- Replaced the welcome-page copy, removed the specified bottom section, and removed the Canadian discovery/CAD line from sign-in and sign-up.
- Added optional multi-select men's and women's preferences across onboarding and My Profile. Selections persist, appear in review, filter tagged demo finds, and shape live searches; unisex and unclassified listings remain eligible.
- Verified with unit/API/database tests, authenticated profile flows, public welcome/signup checks, and the production build. No paid provider searches were run.

## 2026-11-29 — Added multiple clothing and footwear sizes

- Changed the Free sidebar label to “Free Membership” and removed its daily-discovery description.
- Reused selectable chips for clothing and US footwear sizes in onboarding and My Profile. Multiple choices persist, can be independently removed and appear in the onboarding review.
- Trial products match any chosen size. Online searches include all relevant size alternatives. Legacy single-size profiles are normalized on read/save without rewriting stored accounts or changing the database schema.
- Verified 28 unit/API/database tests, the production build, and signed-in desktop/mobile checks for legacy preservation, multiple selection, save/reload, onboarding review and cached listing generation. No Serper provider calls were made during these checks.

## 2026-11-29 — Added click-only online listing generation

- Added only the requested Generate Listings button below the online-market subtitle, using the existing button style. It calls the existing protected Serper endpoint, blocks repeated clicks while pending and leaves trial finds and preferences unchanged.
- Capped online results at five for all memberships without changing filtering, saved-item persistence, provider cache or request limits. Fewer eligible provider results are not filled with fictional or out-of-budget products.
- Verified all 25 tests, production build, desktop/mobile button placement, cached five-result generation and failure preservation. One real button-triggered Serper search also passed, returning two eligible listings for the test profile; navigation, saving, feedback and membership changes made no additional provider calls.
- Confirmed the existing public deployment and production Serper secret presence. The feature still requires republishing to reach the public domain; no production users or data were modified.

## 2026-11-29 — Updated demo notice and narrowed the drop timer panel

- Renamed the Discover notice to “About this demo,” kept the secondhand-fixture note, replaced the Serper point, removed the two requested caveats, and added the classifieds-access limitation.
- Kept the countdown on the right; on narrow screens the timer panel now caps at 190px and wraps its label rather than spanning the page.
- Verified the 25-test suite, production build, and signed-in cached browser flow with desktop/mobile geometry assertions. No Serper searches were made by the browser test.

## 2026-11-29 — Saved-state feedback, stable controls and Canadian autocomplete

- Saved hearts now have a distinct filled colour, retain their accessible pressed state and prevent duplicate clicks during a save. Concurrent save responses merge only the affected item.
- Removed live-search and retry buttons without introducing automatic provider calls; existing cached online listings remain visible.
- Kept active-page filters intact and prevented delayed profile saves from overwriting newer typing or selections.
- Corrected NRCan autocomplete to search typed prefixes, expanded official municipality coverage, removed duplicate labels, and retained authoritative server-side validation.
- Added location unit coverage and signed-in interaction checks for multi-character typing, dropdowns, chips, delayed saves, Calgary/Kamloops, saved filters, reload persistence and mobile layout. Verified 25 unit/database tests, a production build and cached discovery/membership browser flows without spending Serper credits.

## 2026-11-29 — No-charge Premium membership demonstration

- Added explicit demo Premium confirmation from the sidebar and My Profile, advertising up to 150 matching secondhand finds at an illustrative CAD $9.99/month, with no payment, subscription, or payment details.
- Persisted each authenticated account's demo membership independently; My Profile can return to Free without changing saved finds, feedback, or shopping preferences.
- Raised the secondhand trial cap to 150 for Premium while preserving hard budget, size and brand exclusions. Online-market caps and provider request limits remain unchanged; switching plans never calls Serper.
- Removed the demo catalog refresh button from Saved Deals.
- Verified all 23 unit/HTTP/database tests, production build, and signed-in desktop/mobile flows: cancellation, confirmation, 150 eligible entries, reload persistence, profile downgrade, unsaved-edit preservation, and saved finds surviving the downgrade. The browser check used isolated cached fixtures and no Serper calls.

## 2026-11-29 — Secondhand daily trial and market price comparisons

- Declared every fictional trial fixture secondhand while preserving stable saved-product IDs and sample prices.
- Restored the daily five Free (twenty-five Premium) trial selection above a separately capped online-market section; trials remain clearly fictional and independent of live-search failures.
- Added cached Bank of Canada USD/CAD reference rates with source/date, timeout, stale-rate rejection, and explicit unavailable checks.
- Compared ambiguous dollar prices under CAD and USD interpretations. Only the USD-over-maximum ambiguity receives “Unverified price”; known over-budget CAD/USD amounts are excluded. Saved snapshots are reassessed against the current maximum.
- Verified all 22 unit/HTTP/database tests and production build. Signed-in cached browser checks verified section order, five secondhand trial items, three price scenarios, warning labels, saving both item types, feedback/undo, fresh-session restoration, outage resilience and mobile layout. This verification made no Serper calls and removed its private test account/data.

## 2026-11-29 — Serper discovery demonstrator

- Proceeded with the original Serper provider after the user explicitly accepted a demonstrator with clearly labelled Google Shopping links and unconfirmed currency.
- Added user-triggered Canadian shopping searches, evidence-based ranking, separate CAD-verified results and unverified previews, source images and links, and persistent private saved snapshots.
- Kept synthetic Browse fixtures separate; preserved branding, accounts, profile controls, Free/Premium caps, saving, feedback, and undo.
- Added thirty-minute persisted cache, concurrent-click deduplication, daily/account cooldowns, and a persistent fifty-request global demonstrator allowance. No scheduling, purchases, or automatic top-ups.
- Verification: all **21 unit/HTTP/database checks passed**, production build passed, original account/browser suite passed, and a signed-in live browser check returned **two genuine unconfirmed-currency previews**.
- The live check verified source images and labelled links, saved finds across reload/fresh sessions, feedback/undo without provider searches, a cached repeat click, unsaving, and mobile overflow checks. Test identities and private rows were removed.
- Signed-in desktop/mobile screenshots were inspected. The public/unauthenticated preview was also checked.
- Limitations remain visible: currency, stock, delivery, size, and price freshness are not assumed. No deployment or paid top-up was performed.

## 2026-11-29 — Accounts and personalization

### Delivered
- Embedded, branded Replit-managed Clerk registration, verification, sign-in, recovery, sessions and sign-out; Google is offered by the configured development provider.
- Public landing and protected application pages/APIs.
- Six-step resumable onboarding, editable profile and image, confirmation and consent.
- Validated Canadian city selection, optional consent-based location lookup, and configurable radius.
- Persistent personal, source, fulfillment, budget, size, colour, brand, style, condition and product-interest preferences.
- PostgreSQL accounts with server-owned Free/Premium membership, saved finds and feedback.
- Recommendation compatibility with existing hard constraints and new supported soft preferences.
- Confirmed deletion with provider-failure retry, server-side authorization, validation and cross-origin mutation protection.
- Existing logo, brand green, typography, uppercase slogan, catalog, search/filter, saved finds, feedback and undo retained.
- Development live reload now shares the application HTTP server rather than requiring a separate websocket port.

### Verification
- **12/12 automated unit/HTTP/database tests passed**, including the existing 8 ranking tests.
- **TypeScript check and Vite production build passed.**
- **Development browser suite passed** signup, verification, progress resume, onboarding confirmation, saved finds, feedback/undo, editing, responsive profile, sign-out/sign-in, password recovery, two-account isolation, independent-browser persistence and confirmed account deletion.
- Viewed the public page and signed-in desktop dashboard/mobile profile renders. Tested the private API with real Clerk cookies and two independent development identities.
- Browser account checks used Clerk's reserved development test email/code mechanism, not real email delivery. All generated test identities and private rows were cleaned up.

### Limitations and costs
- Google OAuth consent was not completed with a real Google account.
- Real inbox delivery, production authentication, and publishing were not tested; the app was not published.
- Synthetic fixtures have no verified local inventory, shipping coverage, distances, or condition grades. Those preferences persist but do not fabricate or claim unsupported availability.
- No payments, AI integration, live product feeds, marketplace search links, or unauthorized scraping were added.
- No additional paid subscription was introduced. Published Replit app/database usage may incur platform charges.
- NRCan lookup can be unavailable; the UI reports errors and preserves unsaved edits for retry.
