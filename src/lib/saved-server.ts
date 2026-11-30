import "server-only";

import { randomUUID } from "node:crypto";
import { getDatabase } from "./db";
import {
  createAccessCode,
  createSessionToken,
  hashSecret,
  normalizeAccessCode,
  SESSION_SECONDS,
} from "./saved-credentials";
import { MAX_SAVED, type SavedAccount } from "./saved-types";

export class SavedError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function validateFormationId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= 200 &&
    !/[\s\x00-\x1f\x7f]/.test(value)
  );
}

export function validateInitialIds(value: unknown): string[] {
  if (value === undefined) return [];
  if (
    !Array.isArray(value) ||
    value.length > MAX_SAVED ||
    !value.every(validateFormationId)
  ) {
    throw new SavedError(
      400,
      `Simpanan tidak valid atau melebihi ${MAX_SAVED} formasi.`,
    );
  }
  return [...new Set(value)];
}

function accountView(id: string): SavedAccount {
  return { id, label: id.slice(0, 8).toUpperCase() };
}

export async function getSessionAccount(token: string | undefined) {
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  const sql = getDatabase();
  const [session] = await sql`
    SELECT account_id FROM cpns.saved_sessions
    WHERE token_hash = ${hashSecret(token)} AND expires_at > now()
  `;
  return session ? accountView(session.account_id) : null;
}

export async function getSavedIds(accountId: string): Promise<string[]> {
  const rows = await getDatabase()`
    SELECT formation_id FROM cpns.saved_formations
    WHERE account_id = ${accountId}::uuid ORDER BY created_at, formation_id
  `;
  return rows.map((row) => row.formation_id);
}

export async function limitAccess(
  scope: string,
  ip: string,
  maximum: number,
  seconds: number,
) {
  const [bucket] = await getDatabase()`
    INSERT INTO cpns.access_limits (bucket_hash, attempts, expires_at)
    VALUES (${hashSecret(`${scope}:${ip}`)}, 1, now() + ${seconds} * interval '1 second')
    ON CONFLICT (bucket_hash) DO UPDATE SET
      attempts = CASE WHEN cpns.access_limits.expires_at <= now() THEN 1 ELSE cpns.access_limits.attempts + 1 END,
      expires_at = CASE WHEN cpns.access_limits.expires_at <= now() THEN EXCLUDED.expires_at ELSE cpns.access_limits.expires_at END
    RETURNING attempts
  `;
  if (bucket.attempts > maximum)
    throw new SavedError(
      429,
      "Terlalu banyak percobaan. Tunggu beberapa menit sebelum mencoba lagi.",
    );
}

export async function connectSavedAccount(
  action: "create" | "connect",
  code: unknown,
  initialIds: string[],
  previousToken?: string,
) {
  const sql = getDatabase();
  let accessCode: string | undefined;
  let account: SavedAccount;
  if (action === "create") {
    accessCode = createAccessCode();
    account = accountView(randomUUID());
  } else {
    const normalized = normalizeAccessCode(code);
    if (!normalized)
      throw new SavedError(
        400,
        "Kode akses tidak valid. Periksa kembali kode yang kamu masukkan.",
      );
    const [existing] =
      await sql`SELECT id FROM cpns.saved_accounts WHERE code_hash = ${hashSecret(normalized)}`;
    if (!existing)
      throw new SavedError(
        401,
        "Kode akses tidak ditemukan. Periksa kembali kode yang kamu masukkan.",
      );
    account = accountView(existing.id);
  }
  const token = createSessionToken();
  const results = await sql.transaction([
    ...(accessCode
      ? [
          sql`INSERT INTO cpns.saved_accounts (id, code_hash) VALUES (${account.id}::uuid, ${hashSecret(normalizeAccessCode(accessCode)!)})`,
        ]
      : []),
    sql`SELECT id FROM cpns.saved_accounts WHERE id = ${account.id}::uuid FOR UPDATE`,
    sql`
      INSERT INTO cpns.saved_formations (account_id, formation_id)
      SELECT ${account.id}::uuid, incoming.id FROM unnest(${initialIds}::text[]) AS incoming(id)
      WHERE (SELECT count(*) FROM cpns.saved_formations WHERE account_id = ${account.id}::uuid)
        + (SELECT count(*) FROM unnest(${initialIds}::text[]) AS candidate(id)
           WHERE NOT EXISTS (SELECT 1 FROM cpns.saved_formations existing WHERE existing.account_id = ${account.id}::uuid AND existing.formation_id = candidate.id)) <= ${MAX_SAVED}
      ON CONFLICT DO NOTHING
    `,
    sql`INSERT INTO cpns.saved_sessions (token_hash, account_id, expires_at) VALUES (${hashSecret(token)}, ${account.id}::uuid, now() + ${SESSION_SECONDS} * interval '1 second')`,
    sql`DELETE FROM cpns.saved_sessions WHERE expires_at < now()`,
    sql`DELETE FROM cpns.access_limits WHERE expires_at < now() - interval '1 day'`,
    sql`SELECT formation_id FROM cpns.saved_formations WHERE account_id = ${account.id}::uuid ORDER BY created_at, formation_id`,
  ]);
  const savedIds: string[] = results.at(-1)!.map((row) => row.formation_id);
  if (initialIds.some((id) => !savedIds.includes(id))) {
    await revokeSession(token);
    throw new SavedError(
      409,
      `Simpanan gabungan melebihi ${MAX_SAVED} formasi. Hubungkan tanpa memindahkan simpanan lokal.`,
    );
  }
  await revokeSession(previousToken);
  return { account, token, savedIds, ...(accessCode ? { accessCode } : {}) };
}

export async function setSavedFormation(
  accountId: string,
  formationId: string,
  saved: boolean,
) {
  const sql = getDatabase();
  if (!saved) {
    await sql.transaction([
      sql`SELECT id FROM cpns.saved_accounts WHERE id = ${accountId}::uuid FOR UPDATE`,
      sql`DELETE FROM cpns.saved_formations WHERE account_id = ${accountId}::uuid AND formation_id = ${formationId}`,
    ]);
    return;
  }
  const [, inserted] = await sql.transaction([
    sql`SELECT id FROM cpns.saved_accounts WHERE id = ${accountId}::uuid FOR UPDATE`,
    sql`
      INSERT INTO cpns.saved_formations (account_id, formation_id)
      SELECT ${accountId}::uuid, ${formationId}
      WHERE (SELECT count(*) FROM cpns.saved_formations WHERE account_id = ${accountId}::uuid) < ${MAX_SAVED}
        OR EXISTS (SELECT 1 FROM cpns.saved_formations WHERE account_id = ${accountId}::uuid AND formation_id = ${formationId})
      ON CONFLICT (account_id, formation_id) DO UPDATE SET formation_id = EXCLUDED.formation_id
      RETURNING formation_id
    `,
  ]);
  if (!inserted.length)
    throw new SavedError(
      409,
      `Maksimal ${MAX_SAVED} formasi tersimpan. Hapus salah satu sebelum menambahkan lagi.`,
    );
}

export async function revokeSession(token: string | undefined) {
  if (token && /^[a-f0-9]{64}$/.test(token)) {
    await getDatabase()`DELETE FROM cpns.saved_sessions WHERE token_hash = ${hashSecret(token)}`;
  }
}
