import assert from "node:assert/strict";
import test from "node:test";
import {
  matchDegrees,
  numberOrNull,
  parseSource,
  plainText,
} from "../src/lib/normalize";

const row = {
  id: "test-formation",
  event_id: "event",
  nama_event: "Seleksi CASN Nasional 2026",
  jenis_pengadaan: "CPNS",
  nama_pendidikan:
    "S-1 TEKNIK INFORMATIKA | S-1 INFORMATIKA | S-1 SAINS DATA | S-1 STATISTIKA | S-1 SISTEM INFORMASI",
  instansi: "Instansi pengujian",
  nama_jabatan: "Jabatan pengujian",
  lokasi_formasi: "Lokasi pengujian",
  jenis_formasi: "UMUM",
  jumlah: 0,
  penghasilan_min: "5000000",
  penghasilan_max: null,
  jobdesc:
    "<p>Baris pertama &amp; kedua</p><script>alert(1)</script><p>Tugas berikutnya</p>",
  persyaratan: [
    {
      id: "doc",
      nama: "<strong>Ijazah</strong>",
      mandatory: 1,
      wajib_label: "Sesuai ketentuan",
      jenis_formasi_nama: "UMUM",
    },
  ],
};

test("mencocokkan empat program studi tepat dan menormalkan penulisan jenjang", () => {
  assert.deepEqual(
    matchDegrees(
      "S1 Teknik Informatika | S - 1 Informatika; s1 sains data | S - 1 Statistika",
    ),
    [
      "S-1 TEKNIK INFORMATIKA",
      "S-1 INFORMATIKA",
      "S-1 SAINS DATA",
      "S-1 STATISTIKA",
    ],
  );
  assert.deepEqual(
    matchDegrees(
      "S-1 Informatika Medis | S-2 Informatika | D-IV Teknik Informatika | S-1 Sistem Informasi | S-1 Sains Data Terapan | S-2 Sains Data | D-IV Statistika | S-1 Statistika Terapan",
    ),
    [],
  );
  assert.deepEqual(matchDegrees(null), []);
});

test("hanya CPNS, satu lowongan untuk empat prodi, kuota nol dan gaji sebagian dipertahankan", () => {
  const data = parseSource({
    error: false,
    data: [
      row,
      { ...row, id: "pppk", jenis_pengadaan: "PPPK Teknis" },
      { ...row, id: "other", nama_pendidikan: "S-1 ILMU KOMPUTER" },
    ],
  });
  assert.equal(data.length, 1);
  assert.equal(data[0].degrees.length, 4);
  assert.equal(data[0].quota, 0);
  assert.equal(data[0].salaryMin, 5_000_000);
  assert.equal(data[0].salaryMax, null);
  assert.equal(data[0].year, 2026);
  assert.equal(data[0].requirements[0].mandatory, true);
  assert.equal(data[0].requirements[0].condition, "Sesuai ketentuan");
  assert.equal(data[0].requirements[0].text, "Ijazah");
  assert.match(data[0].description!, /Baris pertama & kedua/);
  assert.doesNotMatch(data[0].description!, /script|alert/);
});

test("formasi Sains Data dan Statistika diterima tanpa program studi informatika", () => {
  const data = parseSource({
    error: false,
    data: [
      {
        ...row,
        id: "data-science",
        nama_pendidikan: "S1 Sains Data",
        jumlah: 5,
      },
      {
        ...row,
        id: "statistics",
        nama_pendidikan: "S - 1 Statistika",
        jumlah: 3,
      },
      {
        ...row,
        id: "pppk-data",
        nama_pendidikan: "S-1 SAINS DATA",
        jenis_pengadaan: "PPPK Teknis",
      },
      {
        ...row,
        id: "best-stats",
        nama_pendidikan: "S-1 STATISTIKA",
        jenis_formasi: "LULUSAN TERBAIK",
      },
    ],
  });
  assert.deepEqual(
    data.map((item) => [item.id, item.degrees]),
    [
      ["data-science", ["S-1 SAINS DATA"]],
      ["statistics", ["S-1 STATISTIKA"]],
    ],
  );
  assert.equal(
    data.reduce((sum, item) => sum + (item.quota ?? 0), 0),
    8,
  );
});

test("data kosong berbeda dari galat dan perubahan skema tidak dianggap nol formasi", () => {
  assert.deepEqual(parseSource({ error: false, data: [] }), []);
  assert.throws(() => parseSource({ error: true, data: [] }));
  assert.throws(() => parseSource({ error: false, data: [{ id: "changed" }] }));
  assert.throws(() =>
    parseSource({ error: false, data: [{ ...row, id: null }] }),
  );
});

test("gaji kosong, angka tidak valid, dan dokumen tanpa penanda wajib tetap tidak diketahui", () => {
  for (const value of [null, undefined, "", "not-a-number", -1, NaN, true])
    assert.equal(numberOrNull(value), null);
  const [data] = parseSource({
    error: false,
    data: [
      {
        ...row,
        jumlah: null,
        penghasilan_min: null,
        jobdesc: null,
        persyaratan: [{ nama: "Dokumen pengujian" }],
      },
    ],
  });
  assert.equal(data.quota, null);
  assert.equal(data.salaryMin, null);
  assert.equal(data.description, null);
  assert.equal(data.requirements[0].mandatory, null);
  assert.equal(
    plainText("<img src=x onerror=alert(1)><p>Isi aman</p>"),
    "Isi aman",
  );
});

test("ID ganda tidak menggandakan jumlah lowongan dan kuota", () => {
  assert.equal(parseSource({ error: false, data: [row, row] }).length, 1);
});

test("hanya Umum yang boleh masuk daftar, detail, dan ringkasan", () => {
  const data = parseSource({
    error: false,
    data: [
      row,
      { ...row, id: "ordinary", jenis_formasi: "  umum " },
      { ...row, id: "best", jenis_formasi: "LULUSAN TERBAIK", jumlah: 999 },
      { ...row, id: "best-spaced", jenis_formasi: "  lulusan   terbaik " },
      { ...row, id: "disability", jenis_formasi: "PENYANDANG DISABILITAS" },
      { ...row, id: "papua", jenis_formasi: "PUTRA/PUTRI PAPUA" },
      { ...row, id: "unknown", jenis_formasi: "JENIS BARU" },
      { ...row, id: "empty", jenis_formasi: null },
    ],
  });
  assert.deepEqual(
    data.map((item) => item.id),
    ["test-formation", "ordinary"],
  );
  assert.deepEqual(
    data.map((item) => item.type),
    ["UMUM", "UMUM"],
  );
  assert.equal(
    data.reduce((sum, item) => sum + (item.quota ?? 0), 0),
    0,
  );
});

test("ketentuan STR dipertahankan hanya jika sumber menandai wajib STR", () => {
  const [data] = parseSource({
    error: false,
    data: [{ ...row, is_butuh_str: "1" }],
  });
  assert.equal(data.requirements.length, 2);
  assert.equal(
    data.requirements.filter((item) => item.origin === "portal").length,
    1,
  );
  assert.ok(
    data.requirements.some(
      (item) => item.id === "portal-str" && item.mandatory,
    ),
  );
  const [ordinary] = parseSource({ error: false, data: [row] });
  assert.equal(ordinary.requirements.length, 1);
});
