# Upsight

## Run and verify
- Preserve the imported React/TypeScript + Vite and Express structure.
- Node.js 22; install dependencies with `npm ci`.
- Click Run to launch the `Start application` workflow (`npm run dev`).
- Express serves the UI and `/api` on `0.0.0.0:5000`; `PORT` can override the default.
- Tests: `npm test`. Type checking and production build: `npm run build`.
- Production: `npm run build`, then `npm start`.
- Health endpoint: `GET /api/health`.

## Accounts and persistence
- Replit-managed Clerk handles verified accounts, passwords, recovery, Google where enabled, sessions, and optional profile images. Use the Clerk skill before changing its configuration.
- Keep `/` public; protect private UI and APIs. Browser API requests use same-origin session cookies, not manual bearer tokens.
- Replit PostgreSQL stores private profiles, resumable onboarding, consent, saved finds, feedback, and server-owned membership.
- Apply `server/schema.sql` only to the development database when setting up a new development environment. Never run DDL during startup or deployment builds; Publish handles managed production schema changes.
- New accounts default to Free (5 trial finds). The user explicitly approved a demo-only Premium switch for up to 150 matching secondhand trial finds, advertised as CAD $9.99/month with no actual charge or subscription. Allow changes only through the authenticated, consented demo-membership endpoint; never accept entitlements inside profile/search data. My Profile can switch back to Free without losing saved finds.
- Run database tests with `RUN_DB_TESTS=1 npm test`; browser tests with `RUN_AUTH_TESTS=1 node tests/browser-smoke.mjs`. Browser tests create and remove isolated development Clerk users.

## Product boundaries
- Preserve the existing Upsight identity, #95EBA9 brand colour, Inter/system sans-serif and Georgia typography, navigation, logo, and slogan **YOUR DAILY CATCH**.
- The catalog contains 180 synthetic fixtures, not live offers. Keep labels visible.
- Location selection uses NRCan's official Canadian geographical data. Do not invent coordinates, listing locations, distances, shipping coverage, or condition grades.
- City autocomplete must support partial names across Canadian communities, including Calgary and Kamloops, and retain server-side official-location validation.
- Profile and Saved Finds controls must retain focus and selections during re-renders and delayed requests. Verify real multi-character typing and persistent dropdown/chip selections, not just programmatic field filling.
- Radius, fulfillment and detailed secondhand-condition preferences are saved for future supported feeds; current fixtures cannot substantiate them.
- The user approved a Serper shopping demonstrator with labelled Google Shopping links. All fictional trial items are secondhand and fill the daily 5 Free / up to 150 demo Premium selection; the online-market section retains its separate 5 Free / 25 Premium result cap and unchanged request limits.
- Browse catalog remains available with live and explicitly fictional fixture views. Saved finds persist independently of the daily selection and membership changes. Do not show the refresh demo catalog button in Saved Deals.
- The current demonstrator scope supersedes the earlier currency-comparison experiment: no currency conversion. Only explicitly CAD prices are CAD-budget-verified. Unknown/non-CAD prices remain separate unverified previews; all displayed numeric prices must be at or below the saved maximum.
- Never run scheduled discovery, add another provider, scrape retailers, connect Facebook Marketplace/Kijiji, introduce payments, or purchase provider credits without separate approval.
- The current demonstrator task restores the explicit Search live products dashboard action. Never replace it with automatic searches. Existing cached online results stay visible with freshness labels. Opening pages, changing profiles, saving finds, feedback and undo must not initiate provider searches. The protected Serper API retains its 30-minute cache, 5 uncached searches per UTC day/account, 30-second cooldown and persisted 50-request demonstrator cap.
- Do not add paid services without approval. Keep the existing stack rather than replacing the app.
