import assert from "node:assert/strict";
import test from "node:test";
import {
  createAccessCode,
  createSessionToken,
  hashSecret,
  normalizeAccessCode,
} from "../src/lib/saved-credentials";

test("kode akses baru memiliki delapan karakter alfanumerik setelah CPNS-", () => {
  const codes = Array.from({ length: 50 }, createAccessCode);
  assert.equal(new Set(codes).size, codes.length);
  for (const code of codes) {
    assert.match(code, /^CPNS-[A-Z0-9]{8}$/);
    assert.equal(
      normalizeAccessCode(`  ${code.toLowerCase()}\n`),
      code.replaceAll("-", ""),
    );
    assert.match(hashSecret(normalizeAccessCode(code)!), /^[a-f0-9]{64}$/);
  }
});

test("kode singkat menerima seluruh alfabet dan kode lama tetap valid", () => {
  assert.equal(normalizeAccessCode(" cpns-zw90k2mn\n"), "CPNSZW90K2MN");
  assert.equal(normalizeAccessCode("CPNS-12345678"), "CPNS12345678");
  assert.equal(normalizeAccessCode("CPNS-ZYXWVUTS"), "CPNSZYXWVUTS");
  const legacy = "CPNS-0123ABCD-4567EF89-0123ABCD-4567EF89-0123ABCD";
  assert.equal(
    normalizeAccessCode(legacy.toLowerCase()),
    legacy.replaceAll("-", ""),
  );
});

test("ID publik, masukan rusak, dan kode terlalu panjang bukan kredensial", () => {
  for (const input of [
    null,
    123,
    {},
    "user123",
    "550e8400-e29b-41d4-a716-446655440000",
    "CPNS-' OR 1=1",
    "CPNS-ABC1234",
    "CPNS-ABC123456",
    "CPNS-ABC12@45",
    "CPNS-ABCDE_12",
    "CPNS-" + "A".repeat(39),
    "CPNS-" + "A".repeat(41),
    " ".repeat(101),
  ]) {
    assert.equal(normalizeAccessCode(input), null);
  }
});

test("token sesi berbeda dari kode akses dan hanya hash dipakai untuk pencarian", () => {
  const token = createSessionToken();
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.notEqual(token, createSessionToken());
  assert.notEqual(hashSecret(token), token);
  assert.equal(hashSecret(token).length, 64);
});
