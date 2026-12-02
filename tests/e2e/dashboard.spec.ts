import { expect, test, type Page } from "@playwright/test";
import type { FormationDetail, FormationSummary } from "../../src/lib/types";

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("formasi-cpns:saved-guide:v1", "seen"),
  );
});

const meta = {
  fetchedAt: "2026-11-30T01:00:00.000Z",
  stale: false,
  source: "https://sscasn.bkn.go.id/daftar-formasi/",
  recheckAfter: "2026-11-30T01:15:00.000Z",
};
const data: FormationSummary[] = Array.from({ length: 25 }, (_, index) => ({
  id: `test-${index}`,
  eventId: "test-event",
  event: "Seleksi pengujian 2026",
  year: 2026,
  agency: index % 2 ? "Instansi Uji B" : "Instansi Uji A",
  title: `JABATAN PENGUJIAN ${String(index).padStart(2, "0")}`,
  location: index % 2 ? "Jakarta" : "Bandung",
  type: "UMUM",
  quota: index + 1,
  salaryMin: index === 0 ? null : 5_000_000,
  salaryMax: index === 0 ? null : 6_000_000 + index * 1_000_000,
  degrees: index % 2 ? ["S-1 INFORMATIKA"] : ["S-1 TEKNIK INFORMATIKA"],
}));

async function mockSource(page: Page, rows: FormationSummary[] = data) {
  await page.route("**/api/formasi", (route) =>
    route.fulfill({ json: { data: rows, meta } }),
  );
  await page.route("**/api/formasi/*", (route) => {
    const row = rows.find((item) => route.request().url().endsWith(item.id))!;
    const detail: FormationDetail = {
      ...row,
      education: row.degrees.join(" | "),
      description: "Deskripsi pekerjaan untuk pengujian.",
      ageMin: 18,
      ageMax: 35,
      requirements: [
        {
          id: "test-doc",
          text: "Ijazah untuk pengujian administrasi.",
          mandatory: true,
          condition: null,
          formationType: null,
        },
      ],
    };
    return route.fulfill({ json: { data: detail, meta } });
  });
}

test("empat program studi dapat difilter dan nama dashboard menjadi Formasi CPNS", async ({
  page,
}) => {
  const rows: FormationSummary[] = [
    data[0],
    {
      ...data[0],
      id: "data-science",
      title: "ANALIS DATA PENGUJIAN",
      quota: 5,
      degrees: ["S-1 SAINS DATA"],
    },
    {
      ...data[0],
      id: "statistics",
      title: "STATISTISI PENGUJIAN",
      quota: 4,
      degrees: ["S-1 STATISTIKA"],
    },
    {
      ...data[0],
      id: "shared",
      title: "FORMASI GABUNGAN PENGUJIAN",
      quota: 3,
      degrees: [
        "S-1 TEKNIK INFORMATIKA",
        "S-1 INFORMATIKA",
        "S-1 SAINS DATA",
        "S-1 STATISTIKA",
      ],
    },
  ];
  await mockSource(page, rows);
  await page.goto("/");
  await expect(page).toHaveTitle(
    "Formasi CPNS | Informatika, Sains Data, dan Statistika",
  );
  await expect(
    page.getByRole("heading", { level: 1, name: "Formasi CPNS", exact: true }),
  ).toBeVisible();
  await expect(page.locator(".wordmark")).toHaveText("Formasi CPNS");
  await expect(page.locator(".site-footer > span").first()).toHaveText(
    "Formasi CPNS",
  );
  await expect(page.locator("#degree option")).toHaveText([
    "Semua program studi",
    "S-1 Teknik Informatika",
    "S-1 Informatika",
    "S-1 Sains Data",
    "S-1 Statistika",
  ]);
  await expect(page.getByText("4 lowongan ditemukan")).toBeVisible();
  await expect(page.locator(".metric-number").nth(1)).toHaveText("13");
  for (const [degree, title, label] of [
    ["S-1 SAINS DATA", "ANALIS DATA PENGUJIAN", "S-1 Sains Data"],
    ["S-1 STATISTIKA", "STATISTISI PENGUJIAN", "S-1 Statistika"],
  ]) {
    await page
      .getByLabel("Program studi", { exact: true })
      .selectOption(degree);
    await expect(page.getByText("2 lowongan ditemukan")).toBeVisible();
    await expect(page.locator(".job-link").first()).toHaveText(title);
    await page.locator(".job-link").first().click();
    await expect(
      page.locator(".detail-panel").getByText(label, { exact: true }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Tutup detail formasi" }).click();
  }
  await page.getByLabel("Program studi", { exact: true }).selectOption("");
  await expect(page.getByText("4 lowongan ditemukan")).toBeVisible();
  await expect(page.locator(".metric-number").nth(1)).toHaveText("13");
});

test("filter, urutan, pagination, favorit persisten, detail, dan keyboard", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await mockSource(page);
  await page.goto("/");
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
  await page.getByRole("button", { name: "Halaman berikutnya" }).click();
  await expect(page.locator(".pagination")).toContainText("13–24");
  await page.getByRole("button", { name: "Halaman sebelumnya" }).click();
  await page
    .getByLabel("Program studi", { exact: true })
    .selectOption("S-1 INFORMATIKA");
  await expect(page.getByText("12 lowongan ditemukan")).toBeVisible();
  await page
    .getByLabel("Instansi", { exact: true })
    .selectOption("Instansi Uji B");
  await page
    .getByLabel("Cari jabatan, instansi, atau penempatan")
    .fill("PENGUJIAN 01");
  await expect(page.getByText("1 lowongan ditemukan")).toBeVisible();
  await page.getByRole("button", { name: "Reset filter", exact: true }).click();
  await page.getByLabel("Batas atas estimasi gaji").selectOption("15000000");
  await expect(page.getByText("16 lowongan ditemukan")).toBeVisible();
  await page.getByLabel("Urutkan", { exact: true }).selectOption("salary");
  await expect(page.locator(".job-link").first()).toHaveText(
    "JABATAN PENGUJIAN 24",
  );
  await page.getByRole("button", { name: "Reset filter", exact: true }).click();
  await page
    .getByLabel("Cari jabatan, instansi, atau penempatan")
    .fill("tidak-ada-hasil");
  await expect(page.getByText("Belum ada formasi yang cocok")).toBeVisible();
  await page.getByRole("button", { name: "Reset semua filter" }).click();
  await page.getByLabel("Tahun seleksi").selectOption("2026");
  await page.getByLabel("Urutkan", { exact: true }).selectOption("quota");
  await expect(page.locator(".job-link").first()).toHaveText(
    "JABATAN PENGUJIAN 24",
  );
  await page.locator(".bookmark").first().click();
  await page.reload();
  await page.getByRole("button", { name: "Tersimpan 1", exact: true }).click();
  await expect(page.getByText("1 lowongan ditemukan")).toBeVisible();
  await page.locator(".job-link").first().focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Persyaratan Administrasi" }),
  ).toBeVisible();
  await expect(
    page.getByText("Ijazah untuk pengujian administrasi."),
  ).toBeAttached();
  await expect(
    page.getByText("Deskripsi pekerjaan untuk pengujian."),
  ).toBeVisible();
  await page.getByText("Semua pendidikan yang diterima").click();
  await expect(page.locator("details")).toHaveAttribute("open", "");
  await page.getByRole("button", { name: "Tersimpan", exact: true }).click();
  await expect(page.getByText("Belum ada formasi tersimpan")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".detail-panel")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Lihat semua formasi", exact: true })
    .click();
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
  await page.getByRole("button", { name: "Periksa pembaruan" }).click();
  await expect(
    page.getByRole("button", { name: "Periksa pembaruan" }),
  ).toBeEnabled();
  await expect(
    page.getByText(/Masih menggunakan data pemeriksaan/),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Sumber resmi SSCASN" }),
  ).toHaveAttribute("href", meta.source);
  expect(errors).toEqual([]);
});

test("detail lebih lebar, hanya formasi Umum, dan tanpa filter jenis formasi", async ({
  page,
}) => {
  await mockSource(page);
  await page.goto("/");
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
  await expect(
    page.getByRole("combobox", { name: "Jenis formasi" }),
  ).toHaveCount(0);
  await expect(page.locator(".formation-type")).toHaveText(
    Array(12).fill("Umum"),
  );
  await expect(page.getByText(/Lulusan Terbaik/i)).toHaveCount(0);
  await page.locator(".job-link").first().click();
  const panel = page.locator(".detail-panel");
  await expect(panel).toBeVisible();
  expect((await panel.boundingBox())!.width).toBeGreaterThanOrEqual(560);
  await page.setViewportSize({ width: 1600, height: 1000 });
  expect((await panel.boundingBox())!.width).toBeGreaterThanOrEqual(620);
  await page.setViewportSize({ width: 1024, height: 900 });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  expect((await dialog.boundingBox())!.width).toBeGreaterThanOrEqual(720);
});

test("pemeriksaan pembaruan mempertahankan filter dan menampilkan hasil pemeriksaan sumber baru", async ({
  page,
}) => {
  await mockSource(page);
  let newer = false;
  await page.route("**/api/formasi", (route) =>
    route.fulfill({
      json: {
        data,
        meta: newer
          ? {
              ...meta,
              fetchedAt: "2026-11-30T01:16:00.000Z",
              recheckAfter: "2026-11-30T01:31:00.000Z",
            }
          : meta,
      },
    }),
  );
  await page.goto("/");
  await page
    .getByLabel("Program studi", { exact: true })
    .selectOption("S-1 INFORMATIKA");
  await expect(page.getByText("12 lowongan ditemukan")).toBeVisible();
  newer = true;
  await page.getByRole("button", { name: "Periksa pembaruan" }).click();
  await expect(page.getByText(/Data sumber berhasil diperbarui/)).toBeVisible();
  await expect(page.getByLabel("Program studi", { exact: true })).toHaveValue(
    "S-1 INFORMATIKA",
  );
  await expect(page.getByText("12 lowongan ditemukan")).toBeVisible();
});

test("ponsel: tidak meluber, dialog mengunci fokus dan Escape menutup detail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await mockSource(page);
  await page.goto("/");
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.locator(".job-link").first().click();
  const modal = page.getByRole("dialog");
  await expect(modal).toBeVisible();
  await expect(
    modal.getByRole("heading", { name: "Persyaratan Administrasi" }),
  ).toBeAttached();
  expect(
    await modal.evaluate((element) => element.scrollWidth <= window.innerWidth),
  ).toBe(true);
  await page.getByRole("button", { name: "Tutup detail formasi" }).focus();
  await page.keyboard.press("Shift+Tab");
  expect(
    await modal.evaluate((element) => element.contains(document.activeElement)),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(page.locator(".job-link").first()).toBeFocused();
  await page.setViewportSize({ width: 320, height: 740 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});

test("status memuat, gagal, coba kembali, kosong, dan data lama", async ({
  page,
}) => {
  let stage = "error";
  await page.route("**/api/formasi", async (route) => {
    if (stage === "error") {
      await new Promise((resolve) => setTimeout(resolve, 500));
      return route.fulfill({
        status: 503,
        json: { error: "Sumber pengujian sedang tidak tersedia." },
      });
    }
    if (stage === "empty") return route.fulfill({ json: { data: [], meta } });
    return route.fulfill({ json: { data, meta: { ...meta, stale: true } } });
  });
  await page.goto("/");
  await expect(
    page.getByText("Mengambil data formasi", { exact: true }),
  ).toBeVisible();
  await expect(page.locator(".error-banner")).toContainText(
    "Belum dapat terhubung",
  );
  stage = "empty";
  await page.getByRole("button", { name: "Coba kembali", exact: true }).click();
  await expect(page.getByText("0 lowongan ditemukan")).toBeVisible();
  stage = "stale";
  await page.getByRole("button", { name: "Periksa pembaruan" }).click();
  await expect(page.getByText(/Sumber belum dapat diperbarui/)).toBeVisible();
});

test("detail gagal dapat dicoba kembali dan data yang kosong diberi label", async ({
  page,
}) => {
  await mockSource(page);
  let failed = true;
  await page.route("**/api/formasi/test-0", (route) => {
    if (failed)
      return route.fulfill({
        status: 503,
        json: { error: "Detail pengujian gagal." },
      });
    return route.fulfill({
      json: {
        data: {
          ...data[0],
          education: "S-1 TEKNIK INFORMATIKA",
          ageMin: null,
          ageMax: null,
          description: null,
          requirements: [],
        },
        meta,
      },
    });
  });
  await page.goto("/");
  await page
    .getByLabel("Cari jabatan, instansi, atau penempatan")
    .fill("JABATAN PENGUJIAN 00");
  await page
    .getByRole("button", { name: "JABATAN PENGUJIAN 00", exact: true })
    .click();
  await expect(page.getByText("Detail pengujian gagal.")).toBeVisible();
  failed = false;
  await page.getByRole("button", { name: "Coba muat detail" }).click();
  await expect(page.getByText("Belum tersedia dari sumber resmi.")).toHaveCount(
    2,
  );
  await page.getByRole("button", { name: "Tutup detail formasi" }).click();
  await expect(page.locator(".detail-panel")).toHaveCount(0);
});

test("pembaruan HTTP 503 non-JSON mempertahankan daftar dan dapat dicoba kembali", async ({
  page,
}) => {
  let failing = false;
  await page.route("**/api/formasi", (route) =>
    failing
      ? route.fulfill({
          status: 503,
          contentType: "text/html",
          body: "<h1>Service Unavailable</h1>",
        })
      : route.fulfill({ json: { data, meta } }),
  );
  await page.goto("/");
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
  await page
    .getByLabel("Program studi", { exact: true })
    .selectOption("S-1 INFORMATIKA");
  failing = true;
  await page
    .getByRole("button", { name: "Periksa pembaruan", exact: true })
    .click();
  await expect(page.locator(".error-banner")).toContainText("HTTP 503");
  await expect(page.locator(".error-banner")).toContainText(
    "Daftar sebelumnya tetap ditampilkan",
  );
  await expect(page.getByText("12 lowongan ditemukan")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Periksa pembaruan", exact: true }),
  ).toBeEnabled();
  failing = false;
  await page.getByRole("button", { name: "Coba kembali", exact: true }).click();
  await expect(page.locator(".error-banner")).toHaveCount(0);
  await expect(page.getByLabel("Program studi", { exact: true })).toHaveValue(
    "S-1 INFORMATIKA",
  );
  await expect(page.getByText("12 lowongan ditemukan")).toBeVisible();
});

test("batas waktu pembaruan melepas status memuat dan mempertahankan daftar", async ({
  page,
}) => {
  await page.clock.install();
  let stalled = false;
  await page.route("**/api/formasi", (route) =>
    stalled ? undefined : route.fulfill({ json: { data, meta } }),
  );
  await page.goto("/");
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
  stalled = true;
  await page
    .getByRole("button", { name: "Periksa pembaruan", exact: true })
    .click();
  await page.clock.fastForward(45_001);
  await expect(page.locator(".error-banner")).toContainText(
    "Server terlalu lama merespons",
  );
  await expect(
    page.getByRole("button", { name: "Periksa pembaruan", exact: true }),
  ).toBeEnabled();
  await expect(page.getByText("25 lowongan ditemukan")).toBeVisible();
});

test("logo instansi tampil, nama tetap terbaca, dan inisial menggantikan gambar yang gagal", async ({
  page,
}) => {
  const logoUrl =
    "https://sscasn.bkn.go.id/assets/logo/casn_phtc_2026/logo_badan_gizi_nasional_bgn.webp";
  await page.route(logoUrl, (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28"><rect width="28" height="28" fill="blue"/></svg>',
    }),
  );
  const brandedRows = [
    { ...data[0], agency: "Badan Gizi Nasional" },
    { ...data[1], agency: "Instansi Baru" },
  ];
  await page.route("**/api/formasi", (route) =>
    route.fulfill({ json: { data: brandedRows, meta } }),
  );
  await page.route("**/api/formasi/*", (route) =>
    route.fulfill({
      json: {
        data: {
          ...brandedRows[0],
          education: "S-1 TEKNIK INFORMATIKA",
          description: null,
          requirements: [],
          ageMin: null,
          ageMax: null,
        },
        meta,
      },
    }),
  );
  await page.goto("/");
  const agencyRow = page
    .locator("tbody tr")
    .filter({ hasText: "Badan Gizi Nasional" });
  const logo = page.locator(".job-cell .agency-logo img");
  await expect(logo).toHaveCount(1);
  await expect(logo).toHaveAttribute("src", logoUrl);
  await expect
    .poll(() =>
      logo.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await expect(agencyRow.locator(".agency-name")).toHaveText(
    "Badan Gizi Nasional",
  );
  await expect(page.locator(".job-cell .agency-initials")).toHaveText("IB");
  await agencyRow.locator(".job-link").click();
  await expect(page.locator(".detail-panel .agency-logo img")).toBeVisible();
  await page.getByRole("button", { name: "Tutup detail formasi" }).click();
  await page.route(logoUrl, (route) => route.abort());
  await page.reload();
  await expect(agencyRow.locator(".agency-initials")).toHaveText("BGN");
  await expect(agencyRow.locator(".agency-name")).toHaveText(
    "Badan Gizi Nasional",
  );
});
