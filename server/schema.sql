-- Development schema source. Apply through the development database tool.
-- Replit Publish carries the development schema to production; never run DDL at startup.
CREATE TABLE IF NOT EXISTS upsight_accounts (
  user_id text PRIMARY KEY,
  profile jsonb NOT NULL DEFAULT '{}'::jsonb,
  onboarding_step integer NOT NULL DEFAULT 0 CHECK (onboarding_step BETWEEN 0 AND 5),
  onboarding_complete boolean NOT NULL DEFAULT false,
  consent_at timestamptz,
  consent_version text,
  membership text NOT NULL DEFAULT 'Free' CHECK (membership IN ('Free','Premium')),
  saved jsonb NOT NULL DEFAULT '[]'::jsonb,
  feedback jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','deletion_pending')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- Per-account cached provider responses and saved product snapshots. No scheduled searches.
CREATE TABLE IF NOT EXISTS upsight_discovery (
  user_id text PRIMARY KEY REFERENCES upsight_accounts(user_id) ON DELETE CASCADE,
  products jsonb NOT NULL DEFAULT '[]'::jsonb,
  cached_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  cache_key text,
  fetched_at timestamptz,
  last_request_at timestamptz,
  request_day text,
  daily_requests integer NOT NULL DEFAULT 0
);
-- Lifetime safety cap survives restarts and account deletion; contains no personal data.
CREATE TABLE IF NOT EXISTS upsight_discovery_budget (
  id boolean PRIMARY KEY DEFAULT true CHECK (id=true),
  requests integer NOT NULL DEFAULT 0 CHECK (requests>=0)
);

-- Stable demo posting ages; saved timestamps outlive the daily drop.
CREATE TABLE IF NOT EXISTS upsight_trial_drops (
  user_id text PRIMARY KEY REFERENCES upsight_accounts(user_id) ON DELETE CASCADE,
  drop_day text NOT NULL,
  drop_at timestamptz NOT NULL,
  saved_postings jsonb NOT NULL DEFAULT '{}'::jsonb
);

-- Private AI cache and durable per-account usage limits.
CREATE TABLE IF NOT EXISTS upsight_stylist (
  user_id text PRIMARY KEY REFERENCES upsight_accounts(user_id) ON DELETE CASCADE,
  cache_key text,
  outfits jsonb NOT NULL DEFAULT '[]'::jsonb,
  generated_at timestamptz,
  request_day text,
  daily_requests integer NOT NULL DEFAULT 0,
  last_request_at timestamptz
);
CREATE TABLE IF NOT EXISTS upsight_stylist_budget (
  id boolean PRIMARY KEY DEFAULT true CHECK(id=true),
  requests integer NOT NULL DEFAULT 0 CHECK(requests>=0)
);
