CREATE TABLE IF NOT EXISTS cpns.source_snapshots (
  scope_key text PRIMARY KEY CHECK (length(scope_key) BETWEEN 1 AND 2048),
  payload jsonb NOT NULL CHECK (
    payload @> '{"error": false}'::jsonb
    AND COALESCE(jsonb_typeof(payload->'data') = 'array', false)
  ),
  fetched_at timestamptz NOT NULL
);
