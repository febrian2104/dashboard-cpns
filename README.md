# Formasi CPNS

Dashboard untuk memantau formasi CPNS **Umum** yang secara eksplisit menerima **S-1 Teknik Informatika**, **S-1 Informatika**, **S-1 Sains Data**, atau **S-1 Statistika**. Dibangun dengan Next.js **16.4.6**, React 19, TypeScript, App Router, dan **Tailwind CSS 4.3.5**.

## Tech stack

Versi paket berikut mengacu pada [package-lock.json](./package-lock.json). Daftar dependensi dan perintah proyek tersedia di [package.json](./package.json).

| Bagian             | Teknologi                             | Penggunaan dalam proyek                                                                                                                                                                                               |
| ------------------ | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework aplikasi | Next.js 16.4.6 dengan App Router      | Menyediakan halaman dashboard dan Route Handlers untuk API formasi serta simpanan dalam satu proyek.                                                                                                                  |
| Antarmuka          | React 19.3.1 dan React DOM 19.3.1     | Menyusun komponen dashboard, mengelola filter, pencarian, pagination, panel detail, dan dialog kode akses.                                                                                                            |
| Bahasa             | TypeScript 5.9.3                      | Mendefinisikan tipe data formasi, persyaratan, respons API, dan simpanan. Pemeriksaan tipe memakai mode `strict`.                                                                                                     |
| Styling            | Tailwind CSS 4.3.5 dan plugin PostCSS | Mengatur tampilan putih-biru, layout responsif, ukuran panel, serta status hover, fokus, dan tombol nonaktif. Token warna dan CSS dasar berada di `src/app/globals.css`.                                              |
| Runtime            | Node.js 20.9 atau lebih baru          | Menjalankan Next.js, API server, script database, serta fungsi kriptografi bawaan untuk kode akses, hash, dan token sesi.                                                                                             |
| Database           | Neon PostgreSQL                       | Menyimpan akun berdasarkan hash kode akses, formasi tersimpan, sesi perangkat, batas percobaan akses, dan snapshot formasi untuk cadangan bersama. Struktur tabel dikelola melalui migrasi SQL pada `db/migrations/`. |
| Akses database     | `@neondatabase/serverless` 1.2.2      | Mengirim query SQL berparameter melalui HTTP dari server Next.js ke Neon. Modul database dilindungi dengan `server-only`; koneksi dibaca dari `DATABASE_URL`.                                                         |
| Pengolahan konten  | `html-to-text` 9.0.5                  | Mengubah HTML dari SSCASN menjadi teks untuk deskripsi pekerjaan, pendidikan, dan persyaratan administrasi sebelum ditampilkan.                                                                                       |
| Pengujian unit     | Node.js Test Runner dan `tsx` 4.23.15 | Menjalankan tes TypeScript untuk normalisasi data, penyaringan formasi, cache sumber, dan kode akses melalui `npm test`.                                                                                              |
| Pengujian browser  | Playwright 1.65.1                     | Memeriksa alur filter, urutan, pagination, simpanan, detail, kondisi gagal, tampilan ponsel, dan navigasi keyboard melalui `npm run test:e2e`. Konfigurasi memakai Google Chrome.                                     |
| Deployment         | Vercel                                | Menjalankan aplikasi Next.js dan API server. Environment `DATABASE_URL` menghubungkan deployment ke Neon.                                                                                                             |

Data formasi diambil oleh server Next.js menggunakan Fetch API, lalu dinormalisasi dan disimpan dalam cache memori selama 15 menit. Jika Neon dikonfigurasi, snapshot sumber yang lolos validasi juga disimpan sebagai cadangan bersama antarproses server. Browser meminta data melalui API proyek agar daftar dan detail memakai penyaringan yang sama.

Formasi yang disimpan tanpa menghubungkan kode akses berada di `localStorage` browser. Setelah kode akses dihubungkan, simpanan dibaca dan ditulis ke Neon, sementara sesi perangkat menggunakan cookie HttpOnly. Detail konfigurasi tersedia di [panduan Neon](./docs/neon-setup.md).

## Menjalankan

Butuh Node.js 20.9 atau lebih baru. Node.js 22 disarankan.

```bash
npm ci
npm run dev
```

Buka <http://localhost:3000>. Koneksi internet diperlukan untuk mengambil data SSCASN. Pengambilan data SSCASN tidak memerlukan API key atau konfigurasi `.env`. Konfigurasi Neon tersedia untuk menyiapkan penyimpanan lintas perangkat.

Untuk menjalankan hasil produksi:

```bash
npm run build
npm start
```

## Yang tersedia

- Pencarian jabatan, instansi, dan penempatan.
- Filter empat program studi, tahun seleksi, instansi, dan batas atas estimasi gaji. Semua hasil merupakan formasi Umum sehingga tidak ada filter jenis formasi.
- Urutan bawaan Kebutuhan terbanyak; tersedia juga urutan instansi dan estimasi gaji tertinggi. Setiap halaman memuat 12 lowongan.
- Ringkasan jumlah lowongan, total kursi kebutuhan, dan jumlah instansi sesuai filter.
- Panel detail berisi estimasi gaji, kebutuhan, jenis formasi, pendidikan asli, uraian pekerjaan, rentang usia, serta persyaratan administrasi dan penanda wajib sesuai sumber.
- Formasi dapat disimpan di browser, atau dihubungkan ke Neon lewat kode akses rahasia untuk dibuka dari perangkat lain. Pemindahan simpanan lokal memerlukan pilihan pengguna.
- Logo instansi pada daftar dan panel detail dimuat langsung dari URL resmi SSCASN, tanpa menyimpan berkas gambar di proyek. Instansi yang belum terpetakan atau gambar yang gagal dimuat menampilkan inisial.
- UI putih-biru; panel samping desktop selebar 560–620 piksel; dialog lapang di tablet dan layar penuh di ponsel, dengan navigasi keyboard dan Escape.
- Status memuat, kosong, galat, coba kembali, dan penanda data lama.
- Panduan simpanan terhubung muncul pada kunjungan pertama di setiap browser. Panduan menjelaskan pembuatan kode, penyimpanan formasi, dan pembukaan di perangkat lain; dapat dibuka kembali dari menu simpanan.

## Persiapan database Neon

Panduan database, deployment, dan penggunaan kode akses ada di [docs/neon-setup.md](./docs/neon-setup.md). Isi `DATABASE_URL` menggunakan `.env.local` untuk lokal atau environment server Vercel untuk deployment, lalu jalankan:

```bash
npm run db:check
npm run db:setup
```

`db:setup` membuat tabel pada schema `cpns` tanpa menghapus data. `npm run build` juga menjalankannya melalui `prebuild` jika `DATABASE_URL` tersedia, termasuk untuk branch database baru di Vercel. Tanpa konfigurasi database, dashboard tetap mendukung simpanan browser.

Tombol **Hubungkan simpanan** di kanan atas membuka form pembuatan atau pemasukan kode akses. Kode baru memakai format `CPNS-` diikuti 8 karakter acak berupa huruf kapital A–Z dan angka 0–9, misalnya `CPNS-A1B2C3D4`. Kode berfungsi sebagai kunci rahasia dan hanya hash SHA-256 yang disimpan di database. Kode panjang yang sudah dibuat sebelumnya tetap dapat digunakan. Sesi tiap perangkat memakai token acak 256 bit, disimpan sebagai hash di database serta cookie HttpOnly, SameSite Strict, dan Secure pada produksi, berlaku 30 hari. ID simpanan yang ditampilkan bukan kredensial.

Pada kunjungan pertama, modal **Kenali simpanan terhubung** menjelaskan alurnya. **Hubungkan simpanan** membuka form kode, sementara **Lihat formasi**, tombol Tutup, atau Escape menutup panduan. Membuka panduan tidak membuat akun, membuka sesi, atau memindahkan simpanan lokal. Penanda bahwa panduan sudah ditutup disimpan di `localStorage` dengan kunci `formasi-cpns:saved-guide:v1`, terpisah dari simpanan dan kode akses. Panduan tidak muncul lagi pada browser tersebut setelah ditutup, kecuali data situs dihapus atau penyimpanan browser diblokir. Untuk membacanya kembali, buka menu simpanan lalu **Panduan simpanan terhubung**.

Simpanan terhubung diperbarui saat halaman dimuat, saat tab mendapat fokus kembali, atau lewat **Muat ulang simpanan**. Tidak ada polling atau pembaruan realtime. Simpan/Hapus diproses per formasi dan dibatasi 1.000 formasi per simpanan. Keluar hanya mencabut sesi perangkat tersebut. Kode baru hanya ditampilkan selama halaman pembuatannya masih terbuka; kode yang hilang tidak dapat dipulihkan melalui email. Siapa pun yang memegang kode dapat membuka dan mengubah simpanan tersebut.

API `/api/simpanan` menggunakan sesi dari cookie untuk menentukan pemilik, bukan ID dari body atau URL. Mutasi memerlukan origin yang sama, ukuran body dibatasi 1 MiB, dan query memakai parameter. Batas 10 pembuatan serta 30 percobaan koneksi per IP per 10 menit, dan 300 perubahan per akun per 10 menit, disimpan di database agar berlaku antarproses Vercel. IP memakai header proxy Vercel; deployment dengan proxy lain perlu menyesuaikan sumber IP tepercaya.

## Sumber dan pembaruan

Sumber: [SSCASN BKN](https://sscasn.bkn.go.id/daftar-formasi/). Endpoint yang ditemukan pada JavaScript halaman tersebut:

```text
GET https://api-rekrutmen.bkn.go.id/portal/api/spf
```

Browser hanya menghubungi route Next.js:

```text
GET /api/formasi
GET /api/formasi/:id
GET /api/simpanan
POST /api/simpanan/akun
PUT /api/simpanan
DELETE /api/simpanan
```

Server mengambil data sumber, menyaring CPNS dan jurusan yang cocok, lalu mengirim ringkasan. Persyaratan dan deskripsi lengkap diminta saat detail dibuka. Tag HTML dari sumber dikonversi menjadi teks, bukan dieksekusi.

Jenis formasi selain `UMUM` disingkirkan saat normalisasi di server, termasuk Lulusan Terbaik, disabilitas, putra/putri Papua, serta jenis yang tidak dikenal. Karena sumber yang dipakai bersama sudah dibatasi, jenis tersebut tidak ikut dihitung dalam ringkasan atau muncul melalui endpoint detail. Simpanan lama untuk jenis yang sudah tidak didukung tidak ditampilkan; data simpanannya tidak dihapus dari browser atau database.

Ketentuan STR tambahan pada tampilan portal tetap disertakan jika sumber menandainya. Aturan ini diverifikasi dari JavaScript resmi pada 30 November 2026 dan perlu diperiksa kembali bila portal berubah; lokasinya ada di `portalRequirements` pada `src/lib/normalize.ts`.

Cache memori berlaku 15 menit, dengan satu pengambilan sumber untuk permintaan bersamaan dalam proses yang sama. Jika `DATABASE_URL` tersedia, tabel `cpns.source_snapshots` menyimpan snapshot bersama yang dapat dibaca proses baru. Snapshot dipisahkan menurut versi format, program studi, dan jenis formasi, lalu divalidasi ulang saat dibaca. Penulisan yang terlambat tidak menimpa snapshot yang lebih baru.

Pembaruan dijalankan saat ada permintaan setelah cache kedaluwarsa; **tidak ada jadwal latar belakang atau notifikasi**. Gangguan jaringan, timeout, atau respons sementara HTTP 408/5xx dicoba ulang sekali, dengan batas 15 detik per percobaan. Jika tetap gagal, snapshot terakhir ditampilkan dengan penanda data lama dan waktu pemeriksaan aslinya. Percobaan sumber berikutnya dalam proses tersebut diberi jeda satu menit. Gangguan pembacaan atau penulisan Neon tidak menggagalkan pengambilan sumber yang berhasil.

Tanpa Neon, cadangan hanya berada di memori proses dan hilang saat proses dimulai ulang. Jika sumber gagal dan tidak ada snapshot yang dapat dibaca, API tetap mengembalikan HTTP 503 dengan kode `SSCASN_UNAVAILABLE` serta `Retry-After: 60`. Route daftar dan detail mengatur `maxDuration = 60`; permintaan daftar pada browser dibatasi 45 detik agar tombol kembali dapat digunakan ketika server terlalu lama merespons. Konfigurasi durasi mengikuti [panduan Vercel Functions](https://vercel.com/docs/functions/configuring-functions/duration).

### Alur tombol Periksa pembaruan

1. Tombol dinonaktifkan sementara dan menampilkan `Memeriksa…`. Daftar sebelumnya tetap terlihat.
2. Browser meminta `GET /api/formasi` pada server Next.js.
3. Bila cache belum berumur 15 menit, server mengembalikan snapshot yang sama tanpa mengunduh ulang SSCASN. Proses baru juga dapat memakai snapshot Neon yang masih segar. UI menjelaskan bahwa data masih berasal dari pemeriksaan sebelumnya dan menampilkan kapan sumber dapat diperiksa lagi.
4. Bila cache kosong atau kedaluwarsa dan tidak sedang dalam jeda kegagalan, server memeriksa snapshot Neon, lalu mengambil API SSCASN bila tetap diperlukan. Permintaan bersamaan dalam proses yang sama memakai satu pengambilan sumber.
5. Respons divalidasi, disaring ke CPNS, empat program studi yang didukung, serta formasi Umum. Snapshot dan waktu pemeriksaan baru disimpan di memori.
6. Browser mengganti daftar dan ringkasan, mempertahankan filter/simpanan, serta memperbarui detail yang masih tersedia. Formasi terpilih ditutup bila sudah tidak ada.
7. Bila sumber gagal setelah percobaan ulang, snapshot lama dari memori atau Neon diberi label. Bila belum ada snapshot sama sekali, tampilkan galat dan tombol coba kembali. Daftar yang sudah ada di browser serta filter dipertahankan ketika pembaruan gagal, termasuk bila server mengembalikan halaman galat non-JSON.

Tombol tidak selalu menghubungi SSCASN pada setiap klik dan tidak memaksa melewati cache. Perubahan waktu pemeriksaan berarti sumber berhasil diambil lagi, bukan bukti bahwa ada formasi baru.

Endpoint ini digunakan portal SSCASN dan belum ditemukan dokumentasi kontrak API publik. Struktur dan ketersediaannya dapat berubah. Waktu yang ditampilkan adalah waktu dashboard memeriksa sumber, bukan tanggal perubahan formasi. API ini tidak menyediakan jadwal pendaftaran; dashboard tidak menyatakan suatu lowongan sedang menerima pendaftaran.

Penulisan `S1`, `S-1`, dan kapitalisasi dinormalkan; nama program studi lain tidak dianggap setara. Nama yang didukung adalah `S-1 TEKNIK INFORMATIKA`, `S-1 INFORMATIKA`, `S-1 SAINS DATA`, dan `S-1 STATISTIKA`. Satu lowongan yang menerima beberapa program studi tetap dihitung satu kali. Gaji yang kosong tidak diubah menjadi nol. Rentang penghasilan adalah **estimasi yang dicantumkan SSCASN**, bukan jaminan penghasilan bersih.

## Logo instansi

Registry logo ada di `src/lib/agency-logos.ts`. Browser memuat gambar langsung dari `https://sscasn.bkn.go.id/assets/logo/casn_phtc_2026/`. Folder `public/agency-logos/` hanya berisi `sources.json`, catatan URL sumber dan checksum pada saat verifikasi; tidak ada berkas gambar di folder tersebut. Nama dicocokkan secara tepat setelah normalisasi kapitalisasi/pemisah, serta alias yang dinyatakan dalam registry; pencocokan sebagian tidak digunakan agar logo instansi lain tidak tertukar.

Logo mencakup 24 instansi pada registry pengadaan nasional SSCASN yang diperiksa 30 November 2026. Untuk instansi baru yang belum terpetakan, tambahkan nama instansi dan nama berkas pada registry berdasarkan sumber resmi. Logo tampil sebagai pelengkap nama instansi, dengan dimensi tetap. Komponen memakai `unoptimized` sehingga Next.js tidak mengunduh atau menyimpan salinan optimasi di server; browser tetap dapat menggunakan cache HTTP. Ketersediaan gambar bergantung pada SSCASN, dan kegagalan memuat akan menampilkan inisial.

## Verifikasi

```bash
npm test
npm run typecheck
npm run test:e2e
npm run build
```

Uji browser memakai Google Chrome yang terpasang (`channel: chrome`). Jika belum tersedia, jalankan `npx playwright install chrome` atau sesuaikan konfigurasi Playwright dengan browser yang tersedia. Uji UI menggunakan data pengujian yang ditandai di berkas tes; aplikasi tidak menyertakan data demonstrasi.

Pilihan desain dicatat di [DESIGN.md](./DESIGN.md). Hasil audit antislop mode after disimpan di direktori `anti-slop/`.
