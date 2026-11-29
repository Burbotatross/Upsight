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
