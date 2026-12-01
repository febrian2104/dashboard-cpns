# Menyiapkan Neon untuk dashboard

Koneksi Neon, tabel simpanan, sesi perangkat, API, dan dialog kode akses sudah tersedia. Tanpa koneksi database, fitur Simpan tetap menggunakan localStorage.

## Membuat database lewat Vercel

1. Buka [Neon di Vercel Marketplace](https://vercel.com/marketplace/neon), lalu **Install → Create New Neon Account**.
2. Pilih tim yang memiliki proyek dashboard, paket **Free**, dan nama resource **dashboard-cpns-db**. Pilih region dekat Vercel Functions proyek. Auth dan Realtime opsional tidak diperlukan untuk tahap koneksi ini.
3. Setelah database siap, pilih **Connect a Project** dan proyek dashboard. Aktifkan **Production**, biarkan prefix kosong, lalu **Connect**.
4. Pastikan `DATABASE_URL` muncul di **Settings → Environment Variables**. Integrasi memasukkannya otomatis. Deployment baru diperlukan untuk menggunakan environment yang ditambahkan.

Rujukan: [integrasi Neon yang dikelola Vercel](https://neon.com/docs/guides/vercel-managed-integration).

## Memeriksa koneksi dari proyek lokal

Salin contoh konfigurasi:

```bash
cp .env.example .env.local
```

Di halaman database, buka **Open in Neon → Connect** dan salin connection string Postgres ke `DATABASE_URL` dalam `.env.local`. Ambil URL lengkap dari konsol, termasuk opsi SSL. Untuk mengembangkan fitur yang mengubah data, gunakan branch database pengembangan tersendiri.

```bash
npm run db:check
npm run db:setup
```

`db:check` menampilkan nama database dan versi PostgreSQL. Perintah ini hanya menjalankan SELECT dengan batas tunggu 15 detik. `db:setup` menjalankan seluruh berkas SQL di `db/migrations/` sesuai urutan nama secara atomik pada schema `cpns`: tabel akun, sesi, formasi tersimpan, pembatasan percobaan, dan snapshot sumber. Perintah dapat diulang tanpa menghapus data. Kegagalan menghasilkan exit code 1 tanpa mencetak connection string.

`.env.local` sudah diabaikan Git. Simpan nilai koneksi di environment server, bukan `NEXT_PUBLIC_DATABASE_URL` atau chat.

Rujukan: [koneksi Next.js ke Neon](https://neon.com/docs/guides/nextjs).

## Berkas proyek

- `.env.example`: nama environment yang diperlukan, tanpa kredensial.
- `src/lib/db.ts`: `getDatabase()` untuk kode server Next.js, dilindungi `server-only`. Klien dibuat saat fungsi dipanggil sehingga build dashboard tidak memerlukan database.
- `scripts/check-db.mjs`: membaca environment menggunakan pemuat Next.js dan memeriksa koneksi melalui driver Neon HTTP.
- `db/migrations/001-saved-formations.sql`: struktur awal tabel simpanan.
- `db/migrations/002-source-snapshots.sql`: cadangan data formasi yang dapat dibaca antarproses Vercel.
- `src/lib/source-snapshots.ts`: membaca, memvalidasi ulang, dan menulis snapshot sumber di Neon. Penulisan hanya mengganti snapshot dengan waktu yang sama atau lebih baru.
- `scripts/setup-db.mjs`: membuat tabel; juga dijalankan oleh `prebuild` saat `DATABASE_URL` tersedia.

## Deployment

Pastikan `DATABASE_URL` tersedia untuk environment deployment yang dituju. Commit dan push perubahan ke repository yang terhubung dengan Vercel, atau deploy ulang dengan alur Vercel yang biasa digunakan. Build menjalankan setup tabel secara otomatis. Gunakan branch Neon terpisah untuk Development dan Preview bila environment tersebut dihubungkan.

Setelah deployment berhasil, buka **Hubungkan simpanan** di kanan atas. Pada layar kecil tombol berlabel **Kode akses**.

1. Pilih **Buat kode akses baru** untuk membuat simpanan. Bila ada simpanan lokal, centang pilihan pemindahan jika ingin membawanya ke database. Daftar lokal dihapus hanya setelah pemindahan berhasil.
2. Salin kode yang ditampilkan dan simpan secara pribadi. Kode baru berbentuk `CPNS-` diikuti 8 huruf kapital atau angka, misalnya `CPNS-A1B2C3D4`. Kode hanya tersedia selama halaman tersebut masih terbuka dan tidak dapat dipulihkan lewat email. Kode panjang yang dibuat sebelumnya tetap dapat digunakan.
3. Pada perangkat lain, pilih tombol yang sama, masukkan kode, lalu **Buka simpanan**. Simpanan lokal perangkat lain tetap terpisah kecuali pemindahan dipilih secara eksplisit.
4. Setelah terhubung, tindakan Simpan/Hapus masuk ke database. Daftar diperiksa kembali saat halaman dimuat, tab aktif kembali, atau lewat **Muat ulang simpanan**. Tidak ada polling atau langganan realtime.
5. **Lepaskan perangkat ini** mencabut sesi perangkat tersebut; data dan sesi perangkat lain tetap tersedia. Sesi berlaku 30 hari.

Siapa pun yang mengetahui kode dapat membuka dan mengubah simpanan itu. ID simpanan yang tampil di dialog hanya penanda, tidak bisa dipakai sebagai kode akses.

## Cadangan formasi dan respons HTTP 503

Snapshot formasi merupakan salinan data publik SSCASN, terpisah dari simpanan pribadi pengguna. Setelah pengambilan sumber berhasil, aplikasi menyimpan snapshot di `cpns.source_snapshots`. Proses baru membaca snapshot tersebut sehingga tidak bergantung pada cadangan memori proses sebelumnya. Snapshot lama tetap dapat ditampilkan dengan penanda data lama jika SSCASN gagal diperbarui.

Jika `/api/formasi` mengembalikan 503, periksa isi respons dan log Vercel Functions. Kode `SSCASN_UNAVAILABLE` berarti aplikasi belum memperoleh data sumber dan tidak memiliki snapshot yang dapat dibaca. Log `[SSCASN] Pembaruan gagal` mencatat kegagalan sumber, sedangkan log cadangan Neon menandakan pembacaan atau penulisan database gagal. Pastikan `DATABASE_URL` tersedia di Production dan migrasi `002-source-snapshots.sql` ikut dijalankan oleh build terbaru. Penyebab rinci permintaan yang gagal tetap perlu dipastikan melalui log; status 503 saja tidak membuktikan masalah khusus Windows atau browser.

## Verifikasi

Pada 30 November 2026, koneksi lokal berhasil ke PostgreSQL 18.7. Verifikasi deployment Vercel tetap dilakukan setelah kode terbaru diterbitkan.

```bash
npm test
npm run build
RUN_DATABASE_TESTS=1 npm run test:e2e
```

Pengujian database harus memakai database/branch yang memang disediakan untuk pengujian. Skenario lintas perangkat membuat akun uji sementara dan membersihkan akun tersebut sesudahnya. Tanpa `RUN_DATABASE_TESTS=1`, skenario Neon nyata dilewati; skenario UI lainnya tetap berjalan.
