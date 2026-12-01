import { parseSource } from "./normalize";
import {
  DEGREES,
  FORMATION_TYPES,
  type FormationDetail,
  type SourceMeta,
} from "./types";

const API_URL = "https://api-rekrutmen.bkn.go.id/portal/api/spf";
export const SOURCE_URL = "https://sscasn.bkn.go.id/daftar-formasi/";
const TTL = 15 * 60 * 1000;
const RETRY_DELAY = 60 * 1000;
export const CACHE_SCOPE = JSON.stringify([1, DEGREES, FORMATION_TYPES]);

export type SourceSnapshot = {
  rows: FormationDetail[];
  payload: { error: false; data: Record<string, unknown>[] };
  fetchedAt: number;
};
export interface SnapshotStore {
  read(scope: string): Promise<SourceSnapshot | null>;
  write(scope: string, snapshot: SourceSnapshot): Promise<void>;
}
type Cache = {
  scope: string;
  snapshot?: SourceSnapshot;
  pending?: Promise<void>;
  retryAt: number;
};
const globalCache = globalThis as typeof globalThis & {
  sscasnUmumFormationsCache?: Cache;
};
const cache =
  globalCache.sscasnUmumFormationsCache?.scope === CACHE_SCOPE
    ? globalCache.sscasnUmumFormationsCache
    : (globalCache.sscasnUmumFormationsCache = {
        scope: CACHE_SCOPE,
        retryAt: 0,
      });

class SourceHttpError extends Error {
  constructor(public status: number) {
    super(`SSCASN merespons HTTP ${status}.`);
  }
}

async function download(): Promise<SourceSnapshot> {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(API_URL, {
        headers: {
          Accept: "application/json",
          Origin: "https://sscasn.bkn.go.id",
          Referer: "https://sscasn.bkn.go.id/",
        },
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new SourceHttpError(response.status);
      const payload = await response.json();
      const rows = parseSource(payload);
      const ids = new Set(rows.map((row) => row.id));
      return {
        rows,
        payload: {
          error: false,
          data: (payload.data as Record<string, unknown>[]).filter(
            (row) => typeof row.id === "string" && ids.has(row.id),
          ),
        },
        fetchedAt: Date.now(),
      };
    } catch (error) {
      const temporary =
        error instanceof TypeError ||
        (error instanceof Error && error.name === "TimeoutError") ||
        (error instanceof SourceHttpError &&
          (error.status === 408 || error.status >= 500));
      if (attempt >= 1 || !temporary) throw error;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

export function createFormationSource(
  store?: SnapshotStore,
  state: Cache = { scope: CACHE_SCOPE, retryAt: 0 },
) {
  async function readSharedSnapshot() {
    if (!store) return;
    try {
      const saved = await store.read(CACHE_SCOPE);
      if (
        saved &&
        (!state.snapshot || saved.fetchedAt > state.snapshot.fetchedAt)
      )
        state.snapshot = saved;
    } catch {
      console.warn("[SSCASN] Cadangan Neon tidak dapat dibaca.");
    }
  }

  async function refresh() {
    await readSharedSnapshot();
    if (state.snapshot && Date.now() - state.snapshot.fetchedAt < TTL) return;
    try {
      state.snapshot = await download();
      state.retryAt = 0;
    } catch (error) {
      state.retryAt = Date.now() + RETRY_DELAY;
      console.error(
        "[SSCASN] Pembaruan gagal:",
        error instanceof Error ? error.message : "unknown error",
      );
      if (!state.snapshot) await readSharedSnapshot();
      return;
    }
    if (store) {
      try {
        await store.write(CACHE_SCOPE, state.snapshot);
      } catch {
        console.warn("[SSCASN] Cadangan Neon tidak dapat disimpan.");
      }
    }
  }

  return async function getFormations(): Promise<{
    rows: FormationDetail[];
    meta: SourceMeta;
  }> {
    const expired =
      !state.snapshot || Date.now() - state.snapshot.fetchedAt >= TTL;
    if (expired && Date.now() >= state.retryAt) {
      state.pending ??= refresh().finally(() => {
        state.pending = undefined;
      });
      await state.pending;
    }
    if (!state.snapshot)
      throw new Error(
        "Data SSCASN belum dapat diambil. Silakan coba kembali dalam satu menit.",
      );
    const snapshot = state.snapshot;
    return {
      rows: snapshot.rows,
      meta: {
        fetchedAt: new Date(snapshot.fetchedAt).toISOString(),
        stale: Date.now() - snapshot.fetchedAt >= TTL,
        source: SOURCE_URL,
        recheckAfter: new Date(
          Math.max(snapshot.fetchedAt + TTL, state.retryAt),
        ).toISOString(),
      },
    };
  };
}

const sharedStore: SnapshotStore = {
  async read(scope) {
    if (!process.env.DATABASE_URL?.trim()) return null;
    const { readSourceSnapshot } = await import("./source-snapshots");
    return readSourceSnapshot(scope);
  },
  async write(scope, snapshot) {
    if (!process.env.DATABASE_URL?.trim()) return;
    const { writeSourceSnapshot } = await import("./source-snapshots");
    await writeSourceSnapshot(scope, snapshot);
  },
};

export const getFormations = createFormationSource(sharedStore, cache);

export function sourceError() {
  return Response.json(
    {
      code: "SSCASN_UNAVAILABLE",
      error:
        "Data SSCASN belum dapat diambil. Coba kembali dalam satu menit atau buka sumber resmi.",
    },
    {
      status: 503,
      headers: { "Cache-Control": "no-store", "Retry-After": "60" },
    },
  );
}
