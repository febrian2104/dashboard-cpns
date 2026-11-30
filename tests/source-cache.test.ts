import assert from "node:assert/strict";
import { mock, test } from "node:test";
import { getFormations } from "../src/lib/sscasn";

test("sumber dibagikan untuk permintaan bersamaan, cache 15 menit, fallback ditandai dan galat tidak menjadi data kosong", async () => {
  let time = 1_800_000_000_000;
  let unavailable = true;
  const clock = mock.method(Date, "now", () => time);
  const logger = mock.method(console, "error", () => {});
  const fetcher = mock.method(globalThis, "fetch", async () => {
    if (unavailable) throw new Error("Sumber pengujian tidak tersedia");
    return Response.json({ error: false, data: [] });
  });
  try {
    await assert.rejects(() => getFormations(), /belum dapat diambil/);
    await assert.rejects(() => getFormations(), /belum dapat diambil/);
    assert.equal(fetcher.mock.callCount(), 1);
    time += 60_001;
    unavailable = false;
    const results = await Promise.all([
      getFormations(),
      getFormations(),
      getFormations(),
    ]);
    assert.equal(fetcher.mock.callCount(), 2);
    assert.equal(results[0].meta.stale, false);
    assert.deepEqual(results[0].rows, []);
    await getFormations();
    assert.equal(fetcher.mock.callCount(), 2);
    time += 15 * 60 * 1000 + 1;
    unavailable = true;
    const stale = await getFormations();
    assert.equal(stale.meta.stale, true);
    assert.equal(stale.meta.fetchedAt, results[0].meta.fetchedAt);
    await getFormations();
    assert.equal(fetcher.mock.callCount(), 3);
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
