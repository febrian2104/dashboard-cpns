import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Formasi CPNS | Informatika, Sains Data, dan Statistika",
  description:
    "Temukan formasi CPNS Umum untuk S-1 Teknik Informatika, S-1 Informatika, S-1 Sains Data, dan S-1 Statistika. Bandingkan kebutuhan, estimasi gaji, persyaratan administrasi, dan deskripsi pekerjaan dari SSCASN.",
  robots: { index: false, follow: false },
  icons: { icon: "data:," },
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
