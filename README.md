# Upsight — v0.1 development prototype
ENTI 333 · Canada · CAD

A unified fashion recommendation preview for new and secondhand goods. **All 180 catalog records, prices and images are synthetic fixtures.** No external scraping, purchase links, live inventory, real accounts, LLM or payments are connected. Do not enter confidential data. Browser local storage retains preferences, saved IDs and feedback; the server receives those preferences for stateless ranking. Plan switching is a demonstration, not a security boundary. Feedback undo history lasts only for the current session.

## Replit setup
Import this ZIP at https://replit.com/import using the ZIP option. If the option is unavailable, extract the files and import a GitHub repository containing them. Use Node.js 22. In Shell run `npm install`, `npm test`, `npm run build`, then `npm run dev`. Open the web preview (port 3000). No credentials required. Production build: `npm run build`; production server: `npm start`. Choose a server-capable deployment, not static hosting. Review costs before publishing.

## Architecture
- `src/main.tsx` React/TypeScript dashboard, preferences, filters and browser persistence.
- `src/style.css` responsive visual styling.
- `server/index.mjs` Express API and Vite middleware in development; serves dist in production.
- `server/catalog.mjs` deterministic synthetic fixtures.
- `server/ranking.mjs` eligibility, ranking, score traces and quota caps per preview.
- `tests/ranking.test.mjs` dependency-free ranking tests (eight passed during generation).
- `PRD.md` original product specification; current implementation is intentionally incomplete.

API: GET /api/health, GET /api/catalog, POST /api/recommendations (JSON profile and feedback map).

Ranking: hard CAD/budget/excluded brand/known size gates, style and interest scores, watch phrase boost, capped feedback adjustment, minimum score 35, deduplication and brand cap, then 5/25 limits. Value and freshness are not scored because this catalog lacks real evidence. Default CAD120 cap is a design choice; users can edit it. This is a simplified preview, not the final PRD scoring model. Browse catalog is separate from the capped recommendation list.

## Verification
`node --test tests/*.test.mjs` passed 8 tests. npm registry access failed in the generation environment; dependency installation, TypeScript compilation, HTTP and browser tests remain to be verified in Replit. No lockfile is supplied: commit the generated package-lock.json after install succeeds.

## First Replit Agent task
Read PRD.md and this README. Audit this imported project, install dependencies, run tests and build, then launch and verify preview. Fix any actual runtime/type errors without replacing the app or widening scope. Check mobile navigation, preference persistence, hard budget, empty states, saved products, feedback/undo and plan limits. Add API and browser smoke tests. Report exact test results and create a checkpoint. Keep synthetic labels visible; do not connect external feeds or APIs. Next, propose an implementation plan for authentication and PostgreSQL with per-user isolation. Do not implement those until approved.

## Next milestones
Authentication and database; confirmed LLM preference extraction; validated feed imports; idempotent daily epochs and per-user quotas; more complete feedback and ranking evidence; permitted manual listing evaluation; privacy and user testing; documentation and publishing. No claim of market validation is made.
