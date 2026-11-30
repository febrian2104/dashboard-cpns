import { compile } from "html-to-text";
import {
  DEGREES,
  FORMATION_TYPES,
  type Degree,
  type FormationDetail,
  type Requirement,
} from "./types";

type Row = Record<string, unknown>;
const textConverter = compile({
  wordwrap: false,
  selectors: [
    { selector: "a", options: { ignoreHref: true } },
    { selector: "img", format: "skip" },
  ],
});

function object(value: unknown): value is Row {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function plainText(value: unknown): string {
  if (typeof value !== "string") return "";
  return textConverter(value).trim();
}

function canonicalDegree(value: string) {
  return value
    .toUpperCase()
    .replace(/[–−]/g, "-")
    .replace(/\bS\s*-?\s*1\b/g, "S-1")
    .replace(/\s+/g, " ")
    .trim();
}

export function matchDegrees(value: unknown): Degree[] {
  const parts = plainText(value)
    .split(/[|;\n]/)
    .map(canonicalDegree);
  return DEGREES.filter((degree) => parts.includes(degree));
}

export function numberOrNull(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "number" && typeof value !== "string") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

function requirement(value: unknown, index: number): Requirement | null {
  if (!object(value)) return null;
  const text = plainText(value.nama);
  if (!text) return null;
  return {
    id: typeof value.id === "string" ? value.id : `requirement-${index}`,
    text,
    mandatory:
      value.mandatory === 1 || value.mandatory === "1"
        ? true
        : value.mandatory === 0 || value.mandatory === "0"
          ? false
          : null,
    condition: plainText(value.wajib_label) || null,
    formationType: plainText(value.jenis_formasi_nama) || null,
  };
}

function portalRequirements(
  row: Row,
  requirements: Requirement[],
): Requirement[] {
  // The official portal supplements documents for formations requiring STR.
  // Verified in /_astro/DaftarFormasi.muF0-Zga.js on 2026-11-30.
  const additions: Requirement[] = [];
  if (String(row.is_butuh_str) === "1") {
    additions.push({
      id: "portal-str",
      text: "Surat Tanda Register (STR) Tenaga Kesehatan",
      mandatory: true,
      condition:
        "Wajib Sesuai SE Dirjen SDM Kesehatan Nomor HK.02.02/F/4023/2026",
      formationType: null,
      origin: "portal",
    });
  }
  const existing = new Set(
    requirements.map((item) => item.text.toLocaleLowerCase("id")),
  );
  return [
    ...requirements,
    ...additions.filter(
      (item) => !existing.has(item.text.toLocaleLowerCase("id")),
    ),
  ];
}

export function parseSource(payload: unknown): FormationDetail[] {
  if (
    !object(payload) ||
    payload.error !== false ||
    !Array.isArray(payload.data)
  ) {
    throw new Error("Format respons SSCASN tidak dikenali.");
  }
  const result = new Map<string, FormationDetail>();
  for (const value of payload.data) {
    if (
      !object(value) ||
      typeof value.jenis_pengadaan !== "string" ||
      !("nama_pendidikan" in value)
    ) {
      throw new Error("Struktur data formasi SSCASN berubah.");
    }
    if (value.jenis_pengadaan.trim().toUpperCase() !== "CPNS") continue;
    const formationType = plainText(value.jenis_formasi)
      .replace(/\s+/g, " ")
      .toUpperCase();
    if (!FORMATION_TYPES.some((type) => type === formationType)) continue;
    const degrees = matchDegrees(value.nama_pendidikan);
    if (!degrees.length) continue;
    if (
      typeof value.id !== "string" ||
      !plainText(value.instansi) ||
      !plainText(value.nama_jabatan)
    ) {
      throw new Error("Identitas formasi SSCASN tidak lengkap.");
    }
    const event = plainText(value.nama_event);
    const years = event.match(/\b20\d{2}\b/g);
    result.set(value.id, {
      id: value.id,
      eventId: typeof value.event_id === "string" ? value.event_id : event,
      event,
      year: years ? Number(years.at(-1)) : null,
      agency: plainText(value.instansi),
      title: plainText(value.nama_jabatan),
      location: plainText(value.lokasi_formasi) || "Belum dicantumkan",
      type: formationType,
      quota: numberOrNull(value.jumlah),
      salaryMin: numberOrNull(value.penghasilan_min),
      salaryMax: numberOrNull(value.penghasilan_max),
      degrees,
      education: plainText(value.nama_pendidikan),
      description: plainText(value.jobdesc) || null,
      ageMin: numberOrNull(value.usia_min),
      ageMax: numberOrNull(value.usia_max),
      requirements: portalRequirements(
        value,
        Array.isArray(value.persyaratan)
          ? value.persyaratan
              .map(requirement)
              .filter((item): item is Requirement => item !== null)
          : [],
      ),
    });
  }
  return [...result.values()];
}
