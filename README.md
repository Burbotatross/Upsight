# Upsight — personalized discovery demonstrator

Canadian fashion discovery · CAD · **YOUR DAILY CATCH**

Upsight supports independent accounts through Replit-managed Clerk, resumable onboarding, private PostgreSQL shopping profiles, saved finds, and feedback. Discover displays Serper shopping results separately from a personalized selection of **180 fictional secondhand fixtures**. **Generate Listings** below the online-market subtitle explicitly requests up to five matching listings; Browse remains hidden. There is no automatic provider search, scheduler, retailer scraping, payment processing, or AI product generation.

## Running on Replit

- Node.js 22. Install the locked dependencies with `npm ci`.
- Click **Run**, or run `npm run dev`. Express and Vite share port **5000**.
- Production: `npm run build`, then `npm start`.
- The managed Clerk keys and PostgreSQL connection are supplied through Replit's environment. Never copy secret values into code.
- Live search uses the server-only `SERPER_API_KEY` secret. A missing or invalid key produces an explicit error, not synthetic fallback.
- The development database schema is defined in `server/schema.sql` and has been applied to the development database. There is no schema-changing startup script. Replit's Publish flow applies development schema changes to its managed production database.
- Development and production Clerk users are separate; development test accounts do not become production accounts.

## Account journey

The public `/` landing page stays accessible without authentication. Embedded `/sign-up` and `/sign-in` pages provide email/password registration, verification, recovery, and Google sign-in where configured.

New verified users enter six-step onboarding: personal details, validated Canadian shopping location, sources and fulfillment, fit and style, budgets and interests, and profile review with consent. Progress is saved to PostgreSQL on navigation or **Save progress**. Optional shopping questions can be skipped. Returning users resume onboarding or go directly to their dashboard.

`/profile` lets users edit their information, upload an optional profile image through Clerk, change preferences, view membership, sign out, and delete their account with confirmation. Account deletion removes local personal data and the Clerk identity. If Clerk is temporarily unavailable, private data is cleared and a deletion-pending state offers a retry.

## Privacy and persistence

- Identity comes from verified Clerk sessions, not request-supplied IDs.
- Profiles, onboarding status, consent, membership, saved IDs, and feedback live in `upsight_accounts`, keyed by the Clerk identifier. No authentication passwords are stored in PostgreSQL.
- Every private read and write is scoped to the authenticated user. Cross-origin browser mutations are rejected.
- Previous anonymous local-storage data is not silently imported into accounts, to avoid mixing people using the same browser.
- New accounts default to **Free**. The daily secondhand trial is capped at 5 for Free and 150 for demo Premium, subject to saved budget/size/exclusion constraints and available fixtures. Both the sidebar and My Profile offer an explicitly confirmed demo upgrade. The advertised CAD $9.99/month is illustrative only: no payment details, charge, or subscription are created. My Profile can switch back to Free; profile, saved finds and feedback remain unchanged.
- Clothing and US footwear sizes are multi-select in onboarding and My Profile. Any selected size can match a known-size trial item; clearing all sizes removes that preference. Online queries include relevant sizes as alternatives without claiming verified availability. Existing single-size profiles remain compatible, with no database rewrite required.
- Optional men's/women's audience preferences are available in onboarding and My Profile. Selecting one or both filters explicitly tagged fictional secondhand finds and shapes the online search query; listings with no clear audience remain eligible, and unisex fictional finds remain in the daily selection.
- Online-market selection is capped at five for both Free and Premium. Membership changes reload the trial selection without calling Serper or increasing search allowances.
- Private search caches and saved product snapshots live in `upsight_discovery` and are erased on account deletion. The non-personal `upsight_discovery_budget` counter survives account deletion and restarts.
- Profile pictures and authentication email are managed by Clerk. A profile's email is the verified primary account email.

## Location and ranking

Manual city selection uses Natural Resources Canada's official Canadian Geographical Names Database. Optional browser location requires a deliberate action and browser permission; coordinates are sent to NRCan to find nearby communities. Only the chosen community coordinates are saved, not the browser's precise position. No residential address is collected. Default radius: 25 km; supported radii: 5, 10, 25, 50, 100 km.

Maximum spending, excluded brands, known sizes, and chosen new/secondhand sources constrain recommendations. Preferred style, category, brand, colour, general budget, watched products, and feedback influence ranking. Empty optional selections remain unrestricted.

The synthetic catalog has **no verified pickup, shipping coverage, seller distance, physical stock, or secondhand condition grade**. These preferences are stored for future authorized sources but cannot honestly filter current fixtures by location, radius, delivery, or condition grade. The dashboard states this limitation; it does not fabricate distances or exclude online products based on a local radius.

## Live Serper demonstrator

- The **Generate Listings** button calls the protected search API for any signed-in account with a completed profile. Existing online results remain visible; page loads, profile updates, Browse/Saved reloads, saves, and feedback never call Serper. A failed search preserves prior results and reports its error through the existing alert.
- Results are cached per account/query for 30 minutes. Concurrent clicks are deduplicated; uncached searches have a 30-second cooldown, a five-request/account/UTC-day limit, and a persistent 50-request demonstrator-wide cap. Provider failures conservatively count toward these limits. There is no automatic top-up or reset.
- Only shopping terms and broad Canada targeting are sent to Serper, not the account identifier, name, email, city, postal code, or precise coordinates.
- All 180 fictional fixtures are declared secondhand and can populate the daily trial even for profiles that request new online-market products. They stay clearly fictional, use the saved maximum and matching preferences, and occupy separate slots from live products.
- Canadian targeting is not proof of CAD currency. Actual CAD amounts are checked against the maximum; USD amounts are converted using the Bank of Canada's latest daily-average USD/CAD rate. Known over-budget amounts and missing numeric prices are excluded.
- Ambiguous dollar prices are checked as CAD and as USD converted to CAD. If both interpretations fit, no “Unverified price” warning is added; this does not confirm currency. If the nominal CAD amount fits but its USD equivalent exceeds the maximum, the item stays visible with that warning. Rate source/date and both interpretations are shown. If FX is unavailable or older than seven days, budget checks are explicitly unavailable, never silently assumed. Conversion excludes taxes, shipping and payment-provider fees.
- Blocked brands are excluded using observed title/source evidence; with exclusions active, products whose brand cannot be resolved are omitted rather than claimed compliant.
- Google Shopping links are explicitly labelled **Open Google Shopping**, as approved for the demonstrator. Only an actual retailer URL is labelled **View retailer product**.
- Images, titles, prices, and sources come from the provider; missing data remains unknown. Fit, size availability, local stock, delivery, tax, and price freshness are not guaranteed.
- Saved live snapshots persist across cache expiry and sessions. Their historical prices and matches are not represented as current offers. The fictional Browse catalog stays distinctly labelled.
- Public SERP access does not grant ownership of retailer images or guarantee suitability for production reuse; check provider terms and content rights before expanding beyond demonstration.

## Verification

```sh
npm test
RUN_DB_TESTS=1 npm test
npm run build
RUN_AUTH_TESTS=1 node tests/browser-smoke.mjs
# One genuine uncached provider call; only run deliberately with free credits available:
RUN_LIVE_DISCOVERY_TEST=1 node tests/discovery-browser.mjs
```

- Unit/HTTP tests: profile validation, hard/soft ranking preferences, unauthenticated access, and existing ranking behavior.
- Opt-in database tests: generated isolated test accounts, persistence, two-user isolation, CSRF protection, server-owned membership, validated coordinates, saved finds, feedback/undo, and deletion/retry behavior.
- Opt-in browser suite: real development Clerk email/password signup, test-email code verification, onboarding resume/confirmation, saved finds, feedback/undo, profile editing, responsive profile, sign-out/sign-in, password recovery, two actual Clerk users, independent browser persistence, and confirmed deletion.
- Browser tests use Clerk development testing tokens and reserved `+clerk_test` email addresses. Test users and their data are removed afterwards. They do not verify real email delivery or Google OAuth consent.
- The browser script uses Chromium at `/repl/tools/bin/chromium`; set `CHROMIUM_PATH` if it is elsewhere.
- Browser output is ignored under `generated-artifacts/`; do not commit cookies, session state, credentials, or test output.
- Discovery tests cover price/currency evidence, safe links, exclusions, combined limits, caching, deduplication, failures, request caps, and authenticated access. The optional live browser check verifies real products, links, saving across sessions, feedback/undo, free cached repeat searches, and mobile layout.

See `DEVELOPMENT_LOG.md` for the milestone verification record and limitations.

## Costs and scope

No provider credits or paid subscription were purchased. Serper shopping currently reports two credits per uncached request; account credit balances and provider pricing can change. The app does not create subscriptions or buy credits. Replit-managed authentication and PostgreSQL are used, and platform usage can incur charges. No app was published during this milestone. NRCan and Serper availability are outside this app's control.
