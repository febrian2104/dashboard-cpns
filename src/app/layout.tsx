import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Formasi Informatika | Pantau CPNS",
  description:
    "Temukan formasi CPNS untuk S-1 Teknik Informatika dan S-1 Informatika. Bandingkan kebutuhan, estimasi gaji, persyaratan administrasi, dan deskripsi pekerjaan dari SSCASN.",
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
