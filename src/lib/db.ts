import "server-only";

import { neon } from "@neondatabase/serverless";

export function getDatabase(timeoutMs = 15_000) {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    throw new Error("DATABASE_URL belum diatur pada environment server.");
  }

  return neon(databaseUrl, {
    fetchOptions: { signal: AbortSignal.timeout(timeoutMs) },
  });
}
