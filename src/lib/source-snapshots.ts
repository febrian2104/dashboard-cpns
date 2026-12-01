import "server-only";

import { getDatabase } from "./db";
import { parseSource } from "./normalize";
import type { SourceSnapshot } from "./sscasn";

export async function readSourceSnapshot(
  scope: string,
): Promise<SourceSnapshot | null> {
  const [saved] = await getDatabase(5_000)`
    SELECT payload, fetched_at FROM cpns.source_snapshots WHERE scope_key = ${scope}
  `;
  if (!saved) return null;
  const fetchedAt = new Date(saved.fetched_at).getTime();
  if (!Number.isFinite(fetchedAt) || fetchedAt > Date.now() + 60_000)
    throw new Error("Waktu cadangan formasi tidak valid.");
  return {
    rows: parseSource(saved.payload),
    payload: saved.payload,
    fetchedAt,
  };
}

export async function writeSourceSnapshot(
  scope: string,
  snapshot: SourceSnapshot,
) {
  await getDatabase(5_000)`
    INSERT INTO cpns.source_snapshots (scope_key, payload, fetched_at)
    VALUES (${scope}, ${JSON.stringify(snapshot.payload)}::jsonb, ${new Date(snapshot.fetchedAt).toISOString()}::timestamptz)
    ON CONFLICT (scope_key) DO UPDATE SET payload = EXCLUDED.payload, fetched_at = EXCLUDED.fetched_at
    WHERE cpns.source_snapshots.fetched_at <= EXCLUDED.fetched_at
  `;
}
