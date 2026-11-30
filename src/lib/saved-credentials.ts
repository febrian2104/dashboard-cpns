import { createHash, randomBytes, randomInt } from "node:crypto";

export const SESSION_COOKIE = "cpns_saved_session";
export const SESSION_SECONDS = 60 * 60 * 24 * 30;
const ACCESS_CODE_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

export function hashSecret(value: string) {
  return createHash("sha256").update(value).digest("hex");
}

export function normalizeAccessCode(value: unknown) {
  if (typeof value !== "string" || value.length > 100) return null;
  const code = value.replace(/[\s-]/g, "").toUpperCase();
  return /^CPNS(?:[A-Z0-9]{8}|[0-9A-F]{40})$/.test(code) ? code : null;
}

export function createAccessCode() {
  const secret = Array.from(
    { length: 8 },
    () => ACCESS_CODE_ALPHABET[randomInt(ACCESS_CODE_ALPHABET.length)],
  ).join("");
  return `CPNS-${secret}`;
}

export function createSessionToken() {
  return randomBytes(32).toString("hex");
}
