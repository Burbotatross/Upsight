# Upsight — account and personalization milestone

Canadian fashion discovery · CAD · **YOUR DAILY CATCH**

Upsight now supports independent accounts through Replit-managed Clerk, resumable onboarding, private PostgreSQL shopping profiles, saved finds, and feedback. **All 180 catalog records, brands, prices, availability, and illustrations remain synthetic fixtures, not live offers.** No external product feeds, scraping, marketplace redirects, payments, AI service, or daily scheduler is connected.

## Running on Replit

- Node.js 22. Install the locked dependencies with `npm ci`.
- Click **Run**, or run `npm run dev`. Express and Vite share port **5000**.
- Production: `npm run build`, then `npm start`.
- The managed Clerk keys and PostgreSQL connection are supplied through Replit's environment. Never copy secret values into code.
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
- New accounts default to **Free**. Membership is server-owned; Free returns up to 5 qualifying recommendations, Premium up to 25. There is no demo plan switch or payment processing.
- Profile pictures and authentication email are managed by Clerk. A profile's email is the verified primary account email.

## Location and ranking

Manual city selection uses Natural Resources Canada's official Canadian Geographical Names Database. Optional browser location requires a deliberate action and browser permission; coordinates are sent to NRCan to find nearby communities. Only the chosen community coordinates are saved, not the browser's precise position. No residential address is collected. Default radius: 25 km; supported radii: 5, 10, 25, 50, 100 km.

Maximum spending, excluded brands, known sizes, and chosen new/secondhand sources constrain recommendations. Preferred style, category, brand, colour, general budget, watched products, and feedback influence ranking. Empty optional selections remain unrestricted.

The synthetic catalog has **no verified pickup, shipping coverage, seller distance, physical stock, or secondhand condition grade**. These preferences are stored for future authorized sources but cannot honestly filter current fixtures by location, radius, delivery, or condition grade. The dashboard states this limitation; it does not fabricate distances or exclude online products based on a local radius.

## Verification

```sh
npm test
RUN_DB_TESTS=1 npm test
npm run build
RUN_AUTH_TESTS=1 node tests/browser-smoke.mjs
```

- Unit/HTTP tests: profile validation, hard/soft ranking preferences, unauthenticated access, and existing ranking behavior.
- Opt-in database tests: generated isolated test accounts, persistence, two-user isolation, CSRF protection, server-owned membership, validated coordinates, saved finds, feedback/undo, and deletion/retry behavior.
- Opt-in browser suite: real development Clerk email/password signup, test-email code verification, onboarding resume/confirmation, saved finds, feedback/undo, profile editing, responsive profile, sign-out/sign-in, password recovery, two actual Clerk users, independent browser persistence, and confirmed deletion.
- Browser tests use Clerk development testing tokens and reserved `+clerk_test` email addresses. Test users and their data are removed afterwards. They do not verify real email delivery or Google OAuth consent.
- The browser script uses Chromium at `/repl/tools/bin/chromium`; set `CHROMIUM_PATH` if it is elsewhere.
- Browser output is ignored under `generated-artifacts/`; do not commit cookies, session state, credentials, or test output.

See `DEVELOPMENT_LOG.md` for the milestone verification record and limitations.

## Costs and scope

No additional paid service subscription was introduced. Replit-managed authentication and PostgreSQL are used. Published app/database usage can incur Replit charges; no app was published during this milestone. NRCan supplies the public location lookup, and its availability is outside this app's control. No new product or AI integrations were added.
