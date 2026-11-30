const integers = new Intl.NumberFormat("id-ID");
const rupiah = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

export function formatNumber(value: number) {
  return integers.format(value);
}
export function formatRupiah(value: number) {
  return rupiah.format(value);
}

export function salaryRange(min: number | null, max: number | null) {
  if (min === null && max === null) return "Belum dicantumkan";
  if (min !== null && max !== null)
    return min === max
      ? formatRupiah(min)
      : `${formatRupiah(min)} – ${formatRupiah(max)}`;
  return min !== null
    ? `Mulai ${formatRupiah(min)}`
    : `Hingga ${formatRupiah(max!)}`;
}

export function checkedAt(value: string) {
  return (
    new Intl.DateTimeFormat("id-ID", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Jakarta",
    }).format(new Date(value)) + " WIB"
  );
}

export function degreeLabel(value: string) {
  return value === "S-1 TEKNIK INFORMATIKA"
    ? "S-1 Teknik Informatika"
    : "S-1 Informatika";
}

export function formationTypeLabel(value: string) {
  return value === "UMUM"
    ? "Umum"
    : value === "LULUSAN TERBAIK"
      ? "Lulusan Terbaik"
      : value;
}
