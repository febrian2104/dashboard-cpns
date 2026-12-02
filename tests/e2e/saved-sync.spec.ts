import { randomUUID } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { neon } from "@neondatabase/serverless";
import { loadEnvConfig } from "@next/env";
import {
  hashSecret,
  normalizeAccessCode,
  SESSION_COOKIE,
} from "../../src/lib/saved-credentials";

const fixture = [0, 1].map((index) => ({
  id: `sync-test-${index}`,
  eventId: "test",
  event: "Pengujian",
  year: 2026,
  agency: "Instansi Pengujian",
  title: `JABATAN SINKRONISASI ${index}`,
  location: "Jakarta",
  type: "UMUM",
  quota: 2 - index,
  salaryMin: null,
  salaryMax: null,
  degrees: ["S-1 INFORMATIKA"],
}));

test.beforeEach(async ({ context }) => {
  await context.addInitScript(() =>
    localStorage.setItem("formasi-cpns:saved-guide:v1", "seen"),
  );
});

async function mockFormations(page: Page) {
  await page.route("**/api/formasi", (route) =>
    route.fulfill({
      json: {
        data: fixture,
        meta: {
          fetchedAt: "2026-11-30T00:00:00.000Z",
          stale: false,
          source: "https://sscasn.bkn.go.id/daftar-formasi/",
          recheckAfter: "2026-11-30T00:15:00.000Z",
        },
      },
    }),
  );
}

test("simpanan Neon lintas perangkat, isolasi pengguna, validasi akses, dan logout", async ({
  browser,
  baseURL,
}) => {
  test.skip(
    process.env.RUN_DATABASE_TESTS !== "1",
    "Aktifkan RUN_DATABASE_TESTS=1 untuk pengujian database Neon nyata.",
  );
  test.setTimeout(120_000);
  loadEnvConfig(process.cwd(), true);
  const sql = neon(process.env.DATABASE_URL!);
  const ip = `2001:db8:${randomUUID().slice(0, 4)}:${randomUUID().slice(0, 4)}::1`;
  const headers = { "x-vercel-forwarded-for": ip };
  const first = await browser.newContext({
    baseURL,
    extraHTTPHeaders: headers,
  });
  const second = await browser.newContext({
    baseURL,
    extraHTTPHeaders: headers,
  });
  const other = await browser.newContext({
    baseURL,
    extraHTTPHeaders: headers,
  });
  const guest = await browser.newContext({
    baseURL,
    extraHTTPHeaders: headers,
  });
  const accounts: string[] = [];
  await Promise.all(
    [first, second, other, guest].map((context) =>
      context.addInitScript(() =>
        localStorage.setItem("formasi-cpns:saved-guide:v1", "seen"),
      ),
    ),
  );
  const origin = new URL(baseURL!).origin;
  const mutation = { headers: { Origin: origin } };
  try {
    const a = await first.newPage();
    await mockFormations(a);
    await a.goto("/");
    await a.locator(".bookmark").first().click();
    await a
      .getByRole("button", { name: "Hubungkan simpanan", exact: true })
      .click();
    await a.getByRole("checkbox").check();
    await a
      .getByRole("button", { name: "Buat kode akses baru", exact: true })
      .click();
    await expect(
      a.getByLabel("Simpan kode akses ini", { exact: true }),
    ).toBeVisible();
    const code = await a
      .getByLabel("Simpan kode akses ini", { exact: true })
      .inputValue();
    const stateA = await (await first.request.get("/api/simpanan")).json();
    accounts.push(stateA.account.id);
    expect(/^CPNS-[A-Z0-9]{8}$/.test(code)).toBe(true);
    expect(stateA.savedIds).toEqual([fixture[0].id]);
    expect(stateA.accessCode).toBeUndefined();
    expect(
      await a.evaluate(() =>
        localStorage.getItem("formasi-informatika:saved:v1"),
      ),
    ).toBeNull();
    const cookie = (await first.cookies()).find(
      (item) => item.name === SESSION_COOKIE,
    )!;
    expect(cookie.httpOnly).toBe(true);
    expect(cookie.sameSite).toBe("Strict");
    expect(
      await a.evaluate(() => document.cookie.includes("cpns_saved_session")),
    ).toBe(false);
    const [stored] =
      await sql`SELECT code_hash FROM cpns.saved_accounts WHERE id = ${stateA.account.id}::uuid`;
    expect(stored.code_hash === hashSecret(normalizeAccessCode(code)!)).toBe(
      true,
    );
    await a.getByRole("button", { name: "Tutup pengaturan simpanan" }).click();
    await a.reload();
    await expect(
      a.getByRole("button", { name: "Kelola simpanan terhubung" }),
    ).toBeVisible();

    const b = await second.newPage();
    await b.setViewportSize({ width: 390, height: 844 });
    await mockFormations(b);
    await b.goto("/");
    await b
      .getByRole("button", { name: "Hubungkan simpanan", exact: true })
      .click();
    await b
      .getByLabel("Sudah punya kode akses?", { exact: true })
      .fill("user123");
    await b.getByRole("button", { name: "Buka simpanan", exact: true }).click();
    await expect(
      b.getByText(
        "Kode akses tidak valid. Periksa kembali kode yang kamu masukkan.",
      ),
    ).toBeVisible();
    await b
      .getByLabel("Sudah punya kode akses?", { exact: true })
      .fill(code.toLowerCase());
    await b.getByRole("button", { name: "Buka simpanan", exact: true }).click();
    await expect(
      b.getByRole("button", { name: "Kelola simpanan terhubung" }),
    ).toBeVisible();
    await expect(b.locator(".bookmark").first()).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await b.locator(".bookmark").nth(1).click();
    await expect(b.locator(".bookmark").nth(1)).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await a.getByRole("button", { name: "Kelola simpanan terhubung" }).click();
    await a
      .getByRole("button", { name: "Muat ulang simpanan", exact: true })
      .click();
    await expect(
      a.getByRole("button", { name: "Tersimpan 2", exact: true }),
    ).toBeAttached();

    const c = await other.newPage();
    await c.setViewportSize({ width: 320, height: 760 });
    await mockFormations(c);
    await c.goto("/");
    await c
      .getByRole("button", { name: "Hubungkan simpanan", exact: true })
      .click();
    await c
      .getByRole("button", { name: "Buat kode akses baru", exact: true })
      .click();
    await expect(
      c.getByLabel("Simpan kode akses ini", { exact: true }),
    ).toBeVisible();
    expect(
      await c.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const stateC = await (await other.request.get("/api/simpanan")).json();
    accounts.push(stateC.account.id);
    expect(stateC.savedIds).toEqual([]);
    const stale = await other.request.put("/api/simpanan", {
      ...mutation,
      data: {
        expectedAccountId: stateA.account.id,
        formationId: "stale-tab",
        saved: true,
      },
    });
    expect(stale.status()).toBe(409);
    const changed = await other.request.put("/api/simpanan", {
      ...mutation,
      data: {
        accountId: stateA.account.id,
        formationId: "only-user-b",
        saved: true,
      },
    });
    expect(changed.ok()).toBe(true);
    expect(
      (await (await first.request.get("/api/simpanan")).json()).savedIds.sort(),
    ).toEqual(fixture.map((row) => row.id).sort());
    expect(
      (await (await other.request.get("/api/simpanan")).json()).savedIds,
    ).toEqual(["only-user-b"]);

    expect(
      (
        await guest.request.put("/api/simpanan", {
          ...mutation,
          data: { formationId: fixture[0].id, saved: true },
        })
      ).status(),
    ).toBe(401);
    expect(
      (
        await guest.request.post("/api/simpanan/akun", {
          ...mutation,
          data: { action: "connect", code: stateA.account.id },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await first.request.delete("/api/simpanan", {
          headers: { Origin: "https://other.example" },
        })
      ).status(),
    ).toBe(403);
    expect(
      (
        await first.request.put("/api/simpanan", {
          ...mutation,
          data: { formationId: "bad id", saved: true },
        })
      ).status(),
    ).toBe(400);
    expect(
      (
        await first.request.post("/api/simpanan/akun", {
          ...mutation,
          data: {
            action: "connect",
            code,
            initialIds: ["x".repeat(1_100_000)],
          },
        })
      ).status(),
    ).toBe(413);
    const sessionRows =
      await sql`SELECT token_hash FROM cpns.saved_sessions WHERE account_id = ${stateA.account.id}::uuid`;
    expect(sessionRows.every((row) => row.token_hash !== cookie.value)).toBe(
      true,
    );

    const capacity = await first.request.post("/api/simpanan/akun", {
      ...mutation,
      data: {
        action: "connect",
        code,
        initialIds: Array.from(
          { length: 1000 },
          (_, index) => `capacity-${index}-${"x".repeat(180)}`,
        ),
      },
    });
    expect(capacity.status()).toBe(409);
    expect(
      (await (await first.request.get("/api/simpanan")).json()).savedIds,
    ).toHaveLength(2);
    const concurrent = await Promise.all([
      first.request.put("/api/simpanan", {
        ...mutation,
        data: { formationId: "concurrent-a", saved: true },
      }),
      second.request.put("/api/simpanan", {
        ...mutation,
        data: { formationId: "concurrent-b", saved: true },
      }),
    ]);
    expect(concurrent.every((response) => response.ok())).toBe(true);
    expect(
      (await (await first.request.get("/api/simpanan")).json()).savedIds,
    ).toHaveLength(4);
    await Promise.all(
      ["concurrent-a", "concurrent-b"].map((formationId) =>
        first.request.put("/api/simpanan", {
          ...mutation,
          data: { formationId, saved: false },
        }),
      ),
    );

    const attempts = await Promise.all(
      Array.from({ length: 31 }, () =>
        guest.request.post("/api/simpanan/akun", {
          ...mutation,
          data: { action: "connect", code: `CPNS-${"F".repeat(40)}` },
        }),
      ),
    );
    const limited = attempts.find((response) => response.status() === 429);
    expect(Boolean(limited)).toBe(true);
    expect(limited?.headers()["retry-after"]).toBe("600");

    await a
      .getByRole("button", { name: "Lepaskan perangkat ini", exact: true })
      .click();
    await expect(
      a.getByRole("button", { name: "Hubungkan simpanan", exact: true }),
    ).toBeVisible();
    expect(
      (await (await second.request.get("/api/simpanan")).json()).savedIds,
    ).toHaveLength(2);
    expect(
      (await (await first.request.get("/api/simpanan")).json()).account,
    ).toBeNull();
    const revoked = await first.request.get("/api/simpanan", {
      headers: { Cookie: `${SESSION_COOKIE}=${cookie.value}` },
    });
    expect((await revoked.json()).account).toBeNull();
    const secondCookie = (await second.cookies()).find(
      (item) => item.name === SESSION_COOKIE,
    )!;
    await sql`UPDATE cpns.saved_sessions SET expires_at = now() - interval '1 second' WHERE token_hash = ${hashSecret(secondCookie.value)}`;
    expect(
      (await (await second.request.get("/api/simpanan")).json()).account,
    ).toBeNull();
    expect(
      (
        await second.request.put("/api/simpanan", {
          ...mutation,
          data: { formationId: "expired", saved: true },
        })
      ).status(),
    ).toBe(401);
  } finally {
    await Promise.all([
      first.close(),
      second.close(),
      other.close(),
      guest.close(),
    ]);
    for (const id of accounts) {
      await sql`DELETE FROM cpns.saved_accounts WHERE id = ${id}::uuid`;
      await sql`DELETE FROM cpns.access_limits WHERE bucket_hash = ${hashSecret(`save:${id}`)}`;
    }
    for (const scope of ["create", "connect"])
      await sql`DELETE FROM cpns.access_limits WHERE bucket_hash = ${hashSecret(`${scope}:${ip}`)}`;
  }
});

test("kegagalan penyimpanan server tidak ditampilkan sebagai berhasil", async ({
  page,
}) => {
  await mockFormations(page);
  let available = false;
  await page.route("**/api/simpanan", (route) =>
    !available
      ? route.fulfill({
          status: 503,
          json: { error: "Status simpanan pengujian belum tersedia." },
        })
      : route.request().method() === "PUT"
        ? route.fulfill({
            status: 503,
            json: { error: "Koneksi simpanan pengujian gagal." },
          })
        : route.fulfill({
            json: {
              configured: true,
              account: { id: "test-account", label: "PENGUJIAN" },
              savedIds: [],
            },
          }),
  );
  await page.goto("/");
  await expect(
    page.getByText("Status simpanan pengujian belum tersedia."),
  ).toBeVisible();
  await expect(page.locator(".bookmark").first()).toBeDisabled();
  available = true;
  await page
    .getByRole("button", { name: "Coba muat simpanan", exact: true })
    .click();
  await page.locator(".bookmark").first().click();
  await expect(
    page.getByText("Koneksi simpanan pengujian gagal."),
  ).toBeVisible();
  await expect(page.locator(".bookmark").first()).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(
    page.getByRole("button", { name: "Tersimpan 0", exact: true }),
  ).toBeVisible();
});

test("dialog kode akses dapat digunakan dengan keyboard di ponsel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await mockFormations(page);
  await page.route("**/api/simpanan", (route) =>
    route.fulfill({ json: { configured: true, account: null, savedIds: [] } }),
  );
  await page.route("**/api/simpanan/akun", (route) =>
    route.fulfill({
      status: 400,
      json: { error: "Kode akses pengujian tidak valid." },
    }),
  );
  await page.goto("/");
  const trigger = page.getByRole("button", {
    name: "Hubungkan simpanan",
    exact: true,
  });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Buka simpanan", exact: true }),
  ).toBeVisible();
  const close = page.getByRole("button", { name: "Tutup pengaturan simpanan" });
  const create = page.getByRole("button", {
    name: "Buat kode akses baru",
    exact: true,
  });
  await close.focus();
  await page.keyboard.press("Shift+Tab");
  await expect(create).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(close).toBeFocused();
  await page
    .getByLabel("Sudah punya kode akses?", { exact: true })
    .fill("kode-salah");
  await page
    .getByRole("button", { name: "Tampilkan kode", exact: true })
    .click();
  await expect(
    page.getByLabel("Sudah punya kode akses?", { exact: true }),
  ).toHaveAttribute("type", "text");
  await page
    .getByRole("button", { name: "Buka simpanan", exact: true })
    .click();
  await expect(
    page.getByText("Kode akses pengujian tidak valid."),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(trigger).toBeFocused();
});
