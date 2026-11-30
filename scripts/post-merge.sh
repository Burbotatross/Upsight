#!/usr/bin/env bash
# Development-only task merge setup. Never invoke from startup or deploy builds.
set -euo pipefail
if [ "${REPLIT_DEPLOYMENT:-}" = "1" ]; then
  echo "Post-merge setup must only run in development." >&2
  exit 1
fi
npm ci --no-audit --no-fund
node --input-type=module <<'NODE'
import pg from 'pg';
import {readFile} from 'node:fs/promises';
const pool=new pg.Pool({connectionString:process.env.DATABASE_URL});
try {
  await pool.query(await readFile('server/schema.sql','utf8'));
} finally {
  await pool.end();
}
NODE
npm run build
