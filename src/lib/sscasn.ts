import { parseSource } from "./normalize";
import type { FormationDetail, SourceMeta } from "./types";

const API_URL = "https://api-rekrutmen.bkn.go.id/portal/api/spf";
export const SOURCE_URL = "https://sscasn.bkn.go.id/daftar-formasi/";
const TTL = 15 * 60 * 1000;
const RETRY_DELAY = 60 * 1000;

type Snapshot = { rows: FormationDetail[]; fetchedAt: number };
type Cache = {
  snapshot?: Snapshot;
  pending?: Promise<Snapshot>;
  retryAt: number;
};
const globalCache = globalThis as typeof globalThis & {
  sscasnSupportedFormationsCache?: Cache;
};
const cache = (globalCache.sscasnSupportedFormationsCache ??= { retryAt: 0 });

async function download(): Promise<Snapshot> {
  const response = await fetch(API_URL, {
    headers: {
      Accept: "application/json",
      Origin: "https://sscasn.bkn.go.id",
      Referer: "https://sscasn.bkn.go.id/",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(`SSCASN merespons HTTP ${response.status}.`);
  const rows = parseSource(await response.json());
  return { rows, fetchedAt: Date.now() };
}

export async function getFormations(): Promise<{
  rows: FormationDetail[];
  meta: SourceMeta;
}> {
  const expired =
    !cache.snapshot || Date.now() - cache.snapshot.fetchedAt >= TTL;
  if (expired && Date.now() >= cache.retryAt) {
    if (!cache.pending) {
      cache.pending = download()
        .then((snapshot) => {
          cache.snapshot = snapshot;
          cache.retryAt = 0;
          return snapshot;
        })
        .catch((error: unknown) => {
          cache.retryAt = Date.now() + RETRY_DELAY;
          console.error(
            "[SSCASN] Pembaruan gagal:",
            error instanceof Error ? error.message : "unknown error",
          );
          throw error;
        })
        .finally(() => {
          cache.pending = undefined;
        });
    }
    try {
      await cache.pending;
    } catch {
      /* A previous verified snapshot remains usable with a stale label. */
    }
  }
  if (!cache.snapshot)
    throw new Error(
      "Data SSCASN belum dapat diambil. Silakan coba kembali dalam satu menit.",
    );
  const snapshot = cache.snapshot;
  return {
    rows: snapshot.rows,
    meta: {
      fetchedAt: new Date(snapshot.fetchedAt).toISOString(),
      stale: Date.now() - snapshot.fetchedAt >= TTL,
      source: SOURCE_URL,
      recheckAfter: new Date(
        Math.max(snapshot.fetchedAt + TTL, cache.retryAt),
      ).toISOString(),
    },
  };
}

export function sourceError() {
  return Response.json(
    {
      error:
        "Data SSCASN belum dapat diambil. Coba kembali dalam satu menit atau buka sumber resmi.",
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "60" },
    },
  );
}
