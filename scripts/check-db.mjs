import { neon } from "@neondatabase/serverless";
import nextEnv from "@next/env";

nextEnv.loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

const databaseUrl = process.env.DATABASE_URL?.trim();

if (!databaseUrl) {
  console.error(
    "DATABASE_URL belum diatur. Salin .env.example ke .env.local dan isi connection string Neon.",
  );
  process.exitCode = 1;
} else {
  try {
    const sql = neon(databaseUrl, {
      fetchOptions: { signal: AbortSignal.timeout(15_000) },
    });
    const [result] = await sql`
      SELECT
        current_database() AS database,
        current_setting('server_version') AS postgres_version
    `;

    console.log("Koneksi database berhasil.");
    console.log(`Database: ${result.database}`);
    console.log(`PostgreSQL: ${result.postgres_version}`);
  } catch {
    console.error(
      "Koneksi database gagal. Periksa DATABASE_URL, status database Neon, dan koneksi internet. Nilai koneksi tidak ditampilkan.",
    );
    process.exitCode = 1;
  }
}
