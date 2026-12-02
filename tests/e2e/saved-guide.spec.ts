import { expect, test, type Page } from "@playwright/test";

const GUIDE_KEY = "formasi-cpns:saved-guide:v1";

async function mockDashboard(page: Page, connected = false) {
  await page.route("**/api/formasi", (route) =>
    route.fulfill({
      json: {
        data: [
          {
            id: "guide-test",
            eventId: "test",
            event: "Pengujian",
            year: 2026,
            agency: "Instansi Pengujian",
            title: "JABATAN PENGUJIAN",
            location: "Jakarta",
            type: "UMUM",
            quota: 3,
            salaryMin: null,
            salaryMax: null,
            degrees: ["S-1 STATISTIKA"],
          },
        ],
        meta: {
          fetchedAt: "2026-12-02T00:00:00.000Z",
          stale: false,
          source: "https://sscasn.bkn.go.id/daftar-formasi/",
          recheckAfter: "2026-12-02T00:15:00.000Z",
        },
      },
    }),
  );
  await page.route("**/api/simpanan", (route) =>
    route.fulfill({
      json: {
        configured: true,
        account: connected ? { id: "guide-account", label: "PENGUJIAN" } : null,
        savedIds: [],
      },
    }),
  );
}

function guide(page: Page) {
  return page.getByRole("dialog", {
    name: "Kenali simpanan terhubung",
    exact: true,
  });
}

test("panduan muncul saat kunjungan pertama dan tidak muncul kembali setelah ditutup", async ({
  page,
}) => {
  const errors: string[] = [];
  const mutations: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/simpanan"))
      mutations.push(request.method());
  });
  await mockDashboard(page);
  await page.goto("/");
  const modal = guide(page);
  await expect(modal).toBeVisible();
  await expect(
    modal.getByRole("heading", { name: "Buat kode akses", exact: true }),
  ).toBeVisible();
  await expect(
    modal.getByRole("heading", {
      name: "Simpan formasi pilihanmu",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    modal.getByText("Siapa pun yang memegang kode", { exact: false }),
  ).toBeAttached();
  await modal
    .getByRole("button", { name: "Lihat formasi", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(
    await page.evaluate((key) => localStorage.getItem(key), GUIDE_KEY),
  ).toBe("seen");
  await page.reload();
  await expect(page.getByText("1 lowongan ditemukan")).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(mutations).toEqual([]);
  expect(errors).toEqual([]);
});

test("tombol hubungkan membuka form tanpa membuat akun atau memindahkan simpanan", async ({
  page,
}) => {
  let mutations = 0;
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/simpanan"))
      mutations++;
  });
  await page.addInitScript(() =>
    localStorage.setItem(
      "formasi-informatika:saved:v1",
      JSON.stringify(["guide-test"]),
    ),
  );
  await mockDashboard(page);
  await page.goto("/");
  await guide(page)
    .getByRole("button", { name: "Hubungkan simpanan", exact: true })
    .click();
  const access = page.getByRole("dialog", {
    name: "Buka simpanan di perangkat lain",
    exact: true,
  });
  await expect(access).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await expect(
    access.getByLabel("Sudah punya kode akses?", { exact: true }),
  ).toHaveValue("");
  await expect(access.getByRole("checkbox")).not.toBeChecked();
  expect(
    await page.evaluate(() =>
      JSON.parse(localStorage.getItem("formasi-informatika:saved:v1")!),
    ),
  ).toEqual(["guide-test"]);
  expect(mutations).toBe(0);
  await access
    .getByRole("button", { name: "Panduan simpanan terhubung", exact: true })
    .click();
  await expect(guide(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await guide(page)
    .getByRole("button", { name: "Kembali ke simpanan", exact: true })
    .click();
  await expect(access).toBeVisible();
  await access
    .getByRole("button", { name: "Panduan simpanan terhubung", exact: true })
    .click();
  await page.keyboard.press("Escape");
  await expect(access).toBeVisible();
  await access
    .getByRole("button", { name: "Tutup pengaturan simpanan" })
    .click();
  await expect(
    page.getByRole("button", { name: "Hubungkan simpanan", exact: true }),
  ).toBeFocused();
  expect(mutations).toBe(0);
});

test("panduan ponsel dapat digulir dengan keyboard dan tombol tetap terlihat", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await mockDashboard(page);
  await page.goto("/");
  const modal = guide(page);
  await expect(modal).toBeVisible();
  await expect(modal.getByRole("heading", { level: 2 })).toBeFocused();
  const close = modal.getByRole("button", { name: "Tutup panduan simpanan" });
  const last = modal.getByRole("button", {
    name: "Lihat formasi",
    exact: true,
  });
  await expect(last).toBeInViewport();
  await expect(
    modal.getByRole("button", { name: "Hubungkan simpanan", exact: true }),
  ).toBeInViewport();
  await close.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(last).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page.keyboard.press("Tab");
  const content = modal.getByRole("region", {
    name: "Langkah penggunaan simpanan terhubung",
  });
  await expect(content).toBeFocused();
  await page.keyboard.press("End");
  await expect
    .poll(() => content.evaluate((element) => element.scrollTop))
    .toBeGreaterThan(0);
  expect(
    await modal.evaluate(
      (element) => element.scrollWidth <= element.clientWidth,
    ),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(modal).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Hubungkan simpanan", exact: true }),
  ).toBeFocused();
});

test("penyimpanan browser yang diblokir tidak menghalangi penutupan panduan", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(() => {
    const read = Storage.prototype.getItem;
    const write = Storage.prototype.setItem;
    Storage.prototype.getItem = function (key) {
      if (key === "formasi-cpns:saved-guide:v1")
        throw new DOMException("Penyimpanan uji diblokir", "SecurityError");
      return read.call(this, key);
    };
    Storage.prototype.setItem = function (key, value) {
      if (key === "formasi-cpns:saved-guide:v1")
        throw new DOMException("Penyimpanan uji diblokir", "SecurityError");
      return write.call(this, key, value);
    };
  });
  await mockDashboard(page);
  await page.goto("/");
  await guide(page)
    .getByRole("button", { name: "Tutup panduan simpanan" })
    .click();
  await expect(guide(page)).toHaveCount(0);
  await page
    .getByRole("button", { name: "Hubungkan simpanan", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Buka simpanan di perangkat lain" }),
  ).toBeVisible();
  await page.reload();
  await expect(guide(page)).toBeVisible();
  expect(errors).toEqual([]);
});

test("pengguna yang sudah terhubung dapat membaca panduan dan kembali mengelola simpanan", async ({
  page,
}) => {
  let mutations = 0;
  page.on("request", (request) => {
    if (request.method() !== "GET" && request.url().includes("/api/simpanan"))
      mutations++;
  });
  await mockDashboard(page, true);
  await page.goto("/");
  await guide(page)
    .getByRole("button", { name: "Kelola simpanan", exact: true })
    .click();
  const access = page.getByRole("dialog", {
    name: "Simpananmu terhubung",
    exact: true,
  });
  await expect(access).toBeVisible();
  await access
    .getByRole("button", { name: "Panduan simpanan terhubung", exact: true })
    .click();
  await expect(guide(page)).toBeVisible();
  await guide(page)
    .getByRole("button", { name: "Tutup panduan simpanan" })
    .click();
  await expect(access).toBeVisible();
  await expect(
    access.getByRole("button", { name: "Lepaskan perangkat ini", exact: true }),
  ).toBeVisible();
  expect(mutations).toBe(0);
});
