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
- Clothing and footwear sizes support multiple independent selections in onboarding and My Profile. Match any selected size; an empty selection means no preference. Preserve existing single-size profiles when reading or saving them.
- Users may optionally select men's, women's, or both audience preferences in onboarding and My Profile. Unisex trial finds remain included; live searches use the selected audience terms and exclude listings explicitly labeled for the opposing audience. An empty selection keeps the previous broad matching behavior.
- Welcome copy describes the requested discovery concept; the About this demo notice remains the source of truth for current automation limits.
- The Free sidebar membership label is exactly **Free Membership**; omit its “Your daily discovery…” description.
- Radius, fulfillment and detailed secondhand-condition preferences are saved for future supported feeds; current fixtures cannot substantiate them.
- The user approved a Serper shopping demonstrator with labelled Google Shopping links. All fictional trial items are secondhand and fill the daily 5 Free / up to 150 demo Premium selection; online-market generation is capped at five matching listings for every membership, with unchanged request limits.
- Browse catalog stays hidden for now. Saved finds persist independently of the daily selection and membership changes. Do not show the refresh demo catalog button in Saved Deals.
- For ambiguous dollar prices, compare the nominal CAD amount and USD-to-CAD equivalent against the saved maximum. Only warn “Unverified price” if the USD interpretation exceeds the maximum; passing both checks is not proof of listing currency. Use a dated Bank of Canada rate and show conversion assumptions.
- Never run scheduled discovery, add another provider, scrape retailers, connect Facebook Marketplace/Kijiji, introduce payments, or purchase provider credits without separate approval.
- The user approved a single Generate Listings button directly below “Online listings that match your profile.” It is available to every signed-in user with a completed profile, including on the public domain. Only pressing it initiates a search; keep existing cached listings visible on page load. Do not make other visual changes as part of this request. Opening pages, changing profiles, saving finds and feedback must not initiate provider searches. The protected Serper API retains its 30-minute cache and persistent per-account and demonstrator-wide request limits. Show the found listing count and a fresh-search countdown beside it; daily account limits reset at Alberta midnight, alongside the secondhand drop.
- Do not add paid services without approval. Keep the existing stack rather than replacing the app.
- The user requested recurring fictional sellers (20–25 total), separate seller and item hearts, a Favourites area listing sellers before items, and seller pages showing their full demo catalogs. Preserve existing saved finds.
- Source-posting ages for fictional secondhand items are explicitly simulated: start 0–24 hours before a drop is first opened, retain that drop's timestamps across reloads, and retain saved-item timestamps beyond later drops. Never invent source ages or seller identities for live products.
- Stylist is Premium-only; Free navigation opens the existing no-charge demo upgrade dialog. Generate outfits using actual current-drop item IDs and saved style preferences, not fabricated products. Never substitute fixed outfits for unavailable AI or send identifying profile data to the model.
- Stylist uses the user-approved Groq free API tier through the `GROQ_API_KEY` Replit Secret when available. If Groq is unavailable, use profile-ranked ready-made combinations from the current daily drop and label them as ready-made; never present them as Groq-generated. Keep the outfit cards consistent, require a top plus bottom in every look, use distinct top-and-bottom pairings across all three looks, and do not send identifying profile data to AI. Do not use the Gemini key, upgrade to a paid tier, or purchase provider credits without separate approval.
