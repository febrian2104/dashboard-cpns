import { readFile } from "node:fs/promises";
import { neon } from "@neondatabase/serverless";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(
  process.cwd(),
  !process.argv.includes("--production") &&
    process.env.NODE_ENV !== "production",
);

async function setup() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url && process.argv.includes("--if-configured")) {
    console.log(
      "DATABASE_URL belum diatur; dashboard memakai simpanan browser.",
    );
    return;
  }
  if (!url) throw new Error("missing-config");
  const sql = neon(url, {
    fetchOptions: { signal: AbortSignal.timeout(30_000) },
  });
  const source = await readFile(
    new URL("../db/migrations/001-saved-formations.sql", import.meta.url),
    "utf8",
  );
  const statements = source
    .split("-- statement-breakpoint")
    .filter((part) => part.trim());
  await sql.transaction([
    sql`SELECT pg_advisory_xact_lock(hashtextextended('cpns:setup', 0))`,
    ...statements.map((statement) => sql.query(statement)),
  ]);
  console.log("Tabel simpanan CPNS siap. Data yang sudah ada dipertahankan.");
}

try {
  await setup();
} catch {
  console.error(
    "Setup database gagal. Periksa DATABASE_URL, koneksi, dan izin membuat tabel pada database Neon.",
  );
  process.exitCode = 1;
}
