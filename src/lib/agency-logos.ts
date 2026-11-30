type AgencyLogoEntry = {
  agency: string;
  file: string;
  aliases?: readonly string[];
};

const AGENCY_LOGO_BASE_URL =
  "https://sscasn.bkn.go.id/assets/logo/casn_phtc_2026/";

// Names and filenames follow SSCASN's national recruitment logo registry.
// Images load directly from SSCASN; sources.json records their provenance.
export const AGENCY_LOGOS: readonly AgencyLogoEntry[] = [
  {
    agency: "Badan Pengawasan Keuangan dan Pembangunan",
    file: "logo_badan_pengawasan_keuangan_dan_pembangunan_bpkp.webp",
    aliases: ["BPKP"],
  },
  {
    agency: "Badan Pemeriksa Keuangan",
    file: "logo_badan_pemeriksa_keuangan_bpk.webp",
    aliases: ["BPK"],
  },
  {
    agency: "Badan Gizi Nasional",
    file: "logo_badan_gizi_nasional_bgn.webp",
    aliases: ["BGN"],
  },
  {
    agency: "Badan Intelijen Negara",
    file: "logo_badan_intelijen_negara_bin.webp",
    aliases: ["BIN"],
  },
  {
    agency: "Badan Pusat Statistik",
    file: "logo_badan_pusat_statistik_bps.webp",
    aliases: ["BPS"],
  },
  {
    agency: "Badan Siber dan Sandi Negara",
    file: "logo_badan_siber_dan_sandi_negara_bssn.webp",
    aliases: ["BSSN"],
  },
  {
    agency: "Kejaksaan Republik Indonesia",
    file: "logo_kejaksaan_agung_kejagung.webp",
    aliases: ["Kejaksaan Agung"],
  },
  { agency: "Kementerian Agama", file: "logo_kementerian_agama_kemenag.webp" },
  {
    agency: "Kementerian Hak Asasi Manusia",
    file: "logo_kementerian_hak_asasi_manusia_kemenham.webp",
  },
  { agency: "Kementerian Hukum", file: "logo_kementerian_hukum_kemenkum.webp" },
  {
    agency: "Kementerian Imigrasi dan Pemasyarakatan",
    file: "logo_kementerian_imigrasi_dan_pemasyarakatan_kemenimipas.webp",
  },
  {
    agency: "Kementerian Kehutanan",
    file: "logo_kementerian_kehutanan_kemenhut.webp",
  },
  {
    agency: "Kementerian Kelautan dan Perikanan",
    file: "logo_kementerian_kelautan_dan_perikanan_kkp.webp",
  },
  {
    agency:
      "Kementerian Kependudukan Dan Pembangunan Keluarga/Badan Kependudukan Dan Keluarga Berencana Nasional",
    file: "logo_kementerian_kependudukan_dan_pembangunan_keluarga_kemendukbangga.webp",
    aliases: [
      "Kementerian Kependudukan dan Pembangunan Keluarga",
      "Badan Kependudukan dan Keluarga Berencana Nasional",
      "Kemendukbangga/BKKBN",
      "BKKBN",
    ],
  },
  {
    agency: "Kementerian Kesehatan",
    file: "logo_kementerian_kesehatan_kemenkes.webp",
  },
  {
    agency: "Kementerian Keuangan",
    file: "logo_kementerian_keuangan_kemenkeu.webp",
  },
  {
    agency: "Kementerian Koperasi",
    file: "logo_kementerian_koperasi_kemenkop.webp",
  },
  {
    agency: "Kementerian Luar Negeri",
    file: "logo_kementerian_luar_negeri_kemlu.webp",
  },
  {
    agency: "Kementerian Pemuda dan Olahraga",
    file: "logo_kementerian_pemuda_dan_olahraga_kemenpora.webp",
  },
  {
    agency: "Kementerian Pendidikan Dasar dan Menengah",
    file: "logo_kementerian_pendidikan_dasar_dan_menengah_kemendikdasmen.webp",
  },
  {
    agency: "Kementerian Pendidikan Tinggi, Sains, dan Teknologi",
    file: "logo_kementerian_pendidikan_tinggi_sains_dan_teknologi_kemdiktisaintek.webp",
  },
  {
    agency: "Kementerian Pertanian",
    file: "logo_kementerian_pertanian_kementan.webp",
  },
  {
    agency: "Kepolisian Negara",
    file: "logo_kepolisian_negara_republik_indonesia_polri.webp",
    aliases: [
      "Kepolisian Negara Republik Indonesia",
      "Kepolisian Republik Indonesia",
      "Polri",
    ],
  },
  {
    agency: "Mahkamah Agung RI",
    file: "logo_mahkamah_agung_ma.webp",
    aliases: ["Mahkamah Agung", "Mahkamah Agung Republik Indonesia"],
  },
];

function agencyKey(value: string) {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("id")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const logoIndex = new Map(
  AGENCY_LOGOS.flatMap((entry) =>
    [entry.agency, ...(entry.aliases ?? [])].map(
      (name) => [agencyKey(name), entry] as const,
    ),
  ),
);

export function getAgencyLogo(agency: string) {
  const entry = logoIndex.get(agencyKey(agency));
  return entry ? `${AGENCY_LOGO_BASE_URL}${entry.file}` : null;
}

export function getAgencyInitials(agency: string) {
  return (
    agencyKey(agency)
      .split(" ")
      .filter(
        (word) =>
          word && !["dan", "di", "republik", "indonesia"].includes(word),
      )
      .slice(0, 3)
      .map((word) => word[0])
      .join("")
      .toLocaleUpperCase("id") || "?"
  );
}
