CREATE SCHEMA IF NOT EXISTS cpns;
-- statement-breakpoint
CREATE TABLE IF NOT EXISTS cpns.saved_accounts (
  id uuid PRIMARY KEY,
  code_hash text NOT NULL UNIQUE CHECK (code_hash ~ '^[a-f0-9]{64}$'),
  created_at timestamptz NOT NULL DEFAULT now()
);
-- statement-breakpoint
CREATE TABLE IF NOT EXISTS cpns.saved_sessions (
  token_hash text PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{64}$'),
  account_id uuid NOT NULL REFERENCES cpns.saved_accounts(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
-- statement-breakpoint
CREATE INDEX IF NOT EXISTS saved_sessions_expiry ON cpns.saved_sessions (expires_at);
-- statement-breakpoint
CREATE TABLE IF NOT EXISTS cpns.saved_formations (
  account_id uuid NOT NULL REFERENCES cpns.saved_accounts(id) ON DELETE CASCADE,
  formation_id text NOT NULL CHECK (length(formation_id) BETWEEN 1 AND 200),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, formation_id)
);
-- statement-breakpoint
CREATE TABLE IF NOT EXISTS cpns.access_limits (
  bucket_hash text PRIMARY KEY,
  attempts integer NOT NULL CHECK (attempts > 0),
  expires_at timestamptz NOT NULL
);
-- statement-breakpoint
REVOKE ALL ON SCHEMA cpns FROM PUBLIC;
