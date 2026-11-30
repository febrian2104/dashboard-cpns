import "server-only";

import { neon } from "@neondatabase/serverless";

export function getDatabase() {
  const databaseUrl = process.env.DATABASE_URL?.trim();

  if (!databaseUrl) {
    throw new Error("DATABASE_URL belum diatur pada environment server.");
  }

  return neon(databaseUrl, {
    fetchOptions: { signal: AbortSignal.timeout(15_000) },
  });
}
