import assert from "node:assert/strict";
import { mock, test } from "node:test";
import {
  createFormationSource,
  sourceError,
  type SnapshotStore,
  type SourceSnapshot,
} from "../src/lib/sscasn";

const payload = {
  error: false,
  data: [
    {
      id: "cache-test",
      jenis_pengadaan: "CPNS",
      jenis_formasi: "UMUM",
      nama_pendidikan: "S-1 STATISTIKA",
      nama_event: "Pengujian 2026",
      instansi: "Instansi Pengujian",
      nama_jabatan: "Jabatan Pengujian",
      jumlah: 3,
    },
  ],
};

test("sumber dibagikan untuk permintaan bersamaan, cache 15 menit, fallback ditandai dan galat tidak menjadi data kosong", async () => {
  let time = 1_800_000_000_000;
  let unavailable = true;
  const getFormations = createFormationSource();
  const clock = mock.method(Date, "now", () => time);
  const logger = mock.method(console, "error", () => {});
  const fetcher = mock.method(globalThis, "fetch", async () => {
    if (unavailable) throw new TypeError("Sumber pengujian tidak tersedia");
    return Response.json({ error: false, data: [] });
  });
  try {
    await assert.rejects(() => getFormations(), /belum dapat diambil/);
    await assert.rejects(() => getFormations(), /belum dapat diambil/);
    assert.equal(fetcher.mock.callCount(), 2);
    time += 60_001;
    unavailable = false;
    const results = await Promise.all([
      getFormations(),
      getFormations(),
      getFormations(),
    ]);
    assert.equal(fetcher.mock.callCount(), 3);
    assert.equal(results[0].meta.stale, false);
    assert.deepEqual(results[0].rows, []);
    await getFormations();
    assert.equal(fetcher.mock.callCount(), 3);
    time += 15 * 60 * 1000 + 1;
    unavailable = true;
    const stale = await getFormations();
    assert.equal(stale.meta.stale, true);
    assert.equal(stale.meta.fetchedAt, results[0].meta.fetchedAt);
    await getFormations();
    assert.equal(fetcher.mock.callCount(), 5);
    time += 60_001;
    unavailable = false;
    const recovered = await getFormations();
    assert.equal(recovered.meta.stale, false);
    assert.notEqual(recovered.meta.fetchedAt, stale.meta.fetchedAt);
  } finally {
    fetcher.mock.restore();
    clock.mock.restore();
    logger.mock.restore();
  }
});

test("snapshot bersama bertahan pada proses baru dan menjadi cadangan saat SSCASN 503", async () => {
  let time = 1_800_000_000_000;
  let saved: SourceSnapshot | null = null;
  let writes = 0;
  let failing = false;
  const store: SnapshotStore = {
    async read() {
      return saved;
    },
    async write(_scope, snapshot) {
      saved = snapshot;
      writes++;
    },
  };
  const clock = mock.method(Date, "now", () => time);
  const logger = mock.method(console, "error", () => {});
  const fetcher = mock.method(globalThis, "fetch", async () =>
    failing
      ? Response.json({ error: "Pengujian gagal" }, { status: 503 })
      : Response.json(payload),
  );
  try {
    const first = await createFormationSource(store)();
    assert.equal(writes, 1);
    failing = true;
    const second = await createFormationSource(store)();
    assert.equal(fetcher.mock.callCount(), 1);
    assert.equal(second.meta.stale, false);
    assert.equal(second.meta.fetchedAt, first.meta.fetchedAt);
    time += 15 * 60 * 1000 + 1;
    const coldProcess = createFormationSource(store);
    const stale = await coldProcess();
    assert.equal(fetcher.mock.callCount(), 3);
    assert.equal(stale.meta.stale, true);
    assert.equal(stale.meta.fetchedAt, first.meta.fetchedAt);
    assert.equal(stale.rows[0].quota, 3);
    assert.equal(writes, 1);
    await coldProcess();
    assert.equal(fetcher.mock.callCount(), 3);
    assert.equal(new Date(stale.meta.recheckAfter).getTime(), time + 60_000);
  } finally {
    clock.mock.restore();
    logger.mock.restore();
    fetcher.mock.restore();
  }
});

test("HTTP 503 sementara dicoba ulang dan respons sumber rusak tidak menimpa cadangan", async () => {
  let calls = 0;
  let broken = false;
  let saved: SourceSnapshot | null = null;
  let writes = 0;
  const store: SnapshotStore = {
    async read() {
      return saved;
    },
    async write(_scope, snapshot) {
      saved = snapshot;
      writes++;
    },
  };
  let time = 1_800_000_000_000;
  const clock = mock.method(Date, "now", () => time);
  const logger = mock.method(console, "error", () => {});
  const fetcher = mock.method(globalThis, "fetch", async () => {
    calls++;
    if (calls === 1) return new Response(null, { status: 503 });
    return Response.json(
      broken ? { error: false, data: [{ id: "broken" }] } : payload,
    );
  });
  try {
    const initial = await createFormationSource(store)();
    assert.equal(calls, 2);
    assert.equal(writes, 1);
    time += 15 * 60 * 1000 + 1;
    broken = true;
    const stale = await createFormationSource(store)();
    assert.equal(calls, 3);
    assert.equal(writes, 1);
    assert.equal(stale.meta.stale, true);
    assert.equal(stale.meta.fetchedAt, initial.meta.fetchedAt);
    assert.equal(stale.rows[0].id, "cache-test");
  } finally {
    clock.mock.restore();
    logger.mock.restore();
    fetcher.mock.restore();
  }
});

test("gangguan database cadangan tidak menggagalkan data sumber yang valid", async () => {
  const store: SnapshotStore = {
    async read() {
      throw new Error("Database uji tidak tersedia");
    },
    async write() {
      throw new Error("Database uji tidak tersedia");
    },
  };
  const logger = mock.method(console, "warn", () => {});
  const fetcher = mock.method(globalThis, "fetch", async () =>
    Response.json(payload),
  );
  try {
    const getFormations = createFormationSource(store);
    const result = await getFormations();
    assert.equal(result.meta.stale, false);
    assert.equal(result.rows[0].id, "cache-test");
    await getFormations();
    assert.equal(fetcher.mock.callCount(), 1);
    assert.equal(logger.mock.callCount(), 2);
  } finally {
    logger.mock.restore();
    fetcher.mock.restore();
  }
});

test("penolakan akses sumber tidak diulang dan tanpa snapshot tetap menghasilkan 503", async () => {
  const logger = mock.method(console, "error", () => {});
  const fetcher = mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 403 }),
  );
  try {
    await assert.rejects(createFormationSource(), /belum dapat diambil/);
    assert.equal(fetcher.mock.callCount(), 1);
    const failure = sourceError();
    assert.equal(failure.status, 503);
    assert.equal(failure.headers.get("Retry-After"), "60");
    assert.equal((await failure.json()).code, "SSCASN_UNAVAILABLE");
  } finally {
    logger.mock.restore();
    fetcher.mock.restore();
  }
});
