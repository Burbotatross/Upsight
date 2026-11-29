# Upsight

## Run and verify
- Preserve the imported React/TypeScript + Vite and Express structure.
- Node.js 22; install dependencies with `npm ci`.
- Click Run to launch the `Start application` workflow (`npm run dev`).
- Express serves the UI and `/api` on `0.0.0.0:5000`; `PORT` can override the default.
- Tests: `npm test`. Type checking and production build: `npm run build`.
- Production: `npm run build`, then `npm start`.
- Health endpoint: `GET /api/health`.

## Prototype boundaries
- The catalog contains 180 synthetic fixtures, not live offers.
- No credentials, external services, database, real accounts, LLM, or payment connection is needed.
- Preferences, saved products, and feedback persist in browser local storage, not user accounts.
- Keep the synthetic-data labels visible. Do not connect external feeds or replace the stack as part of routine setup.
