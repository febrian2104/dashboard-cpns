# Arah desain dashboard CPNS

Pilihan terbaru pengguna: tampilan putih dan biru menggunakan Tailwind CSS, tabel formasi dengan panel detail yang lebih besar. Pengguna telah melakukan deploy ke Vercel; simpanan lintas perangkat memakai Neon PostgreSQL. Antislop mode after dipilih untuk sesi ini.

- Identitas: Formasi CPNS, alat pencarian formasi untuk S-1 Teknik Informatika, S-1 Informatika, S-1 Sains Data, dan S-1 Statistika. Nama produk berupa teks yang mewakili cakupan empat program studi, tanpa logo atau aset visual buatan.
- ENERGY 1 / RHYTHM 1 / MOTION 1: konsentrasi pada membaca, menyaring, dan membandingkan data.
- Akses simpanan: tombol di kanan atas membuka dialog native agar fokus keyboard tetap di dalam pengaturan. Form masuk dan pembuatan kode memakai satu dialog ringkas; panel biru menekankan kode yang perlu disimpan. Tidak ada aset visual baru. Pada ponsel label tombol dipendekkan menjadi Kode akses agar header muat.
- Panduan awal: dialog putih-biru menjelaskan tiga tindakan nyata, yaitu membuat kode, menyimpan formasi, dan membuka simpanan di perangkat lain. Daftar bernomor mengikuti urutan penggunaan, panel biru menekankan kerahasiaan kode, dan tombol tetap tersedia di bawah konten yang dapat digulir pada ponsel. Panduan muncul sekali per browser setelah ditutup dan dapat dibuka kembali dari menu simpanan. Dialog panduan dan form kode ditampilkan bergantian agar fokus tidak terpecah.
- Pembacaan desain: dashboard pencarian CPNS untuk lulusan informatika, sains data, dan statistika, visual putih-biru yang tenang dan jelas, ENERGY 1 / RHYTHM 1 / MOTION 1.
- Warna: biru untuk tindakan utama, filter aktif, dan formasi terpilih; putih untuk area baca, slate untuk teks; merah hanya untuk status galat.
- Tipografi: font sistem Segoe UI/Arial agar nama jabatan panjang tetap terbaca, tidak memerlukan unduhan font, dan terasa seperti alat kerja.
- Komposisi: pengantar lebih ringkas agar hasil lebih cepat terlihat, ringkasan angka berjarak, filter terkelompok, tabel, panel detail; tidak ada bagian promosi.
- Spasi: ruang lebih besar memisahkan ringkasan dan pencarian; baris tabel lebih rapat agar beberapa pilihan dapat dibandingkan.
- Permukaan: filter dan panel putih memisahkan kontrol dan bacaan dari latar; garis tabel menandai hubungan data, bukan hiasan.
- Panel detail: lebar 560 piksel mulai layar 1280 piksel dan 620 piksel mulai layar 1536 piksel, diperbesar dari 410 piksel agar persyaratan panjang lebih nyaman dibaca.
- Perangkat kecil: tabel berubah menjadi baris vertikal berlabel; detail menjadi dialog hingga 760 piksel pada tablet dan layar penuh pada ponsel, dapat ditutup dengan Escape dan tombol Tutup.
- Motif: penekanan tipografis pada nama jurusan dan angka kebutuhan, dengan garis pemisah tabel yang konsisten.
- Data: angka hanya dihitung dari sumber SSCASN, gaji disebut estimasi, data kosong ditandai, waktu pemeriksaan dan status cache terlihat.
- Jenis formasi: hanya Umum, disaring pada server sehingga daftar, ringkasan, detail, dan favorit memakai cakupan yang sama. Filter jenis formasi dihapus karena hanya ada satu pilihan; bidang Instansi memakai ruang yang tersedia agar nama panjang lebih mudah dibaca.
- Tailwind: utility class untuk komposisi, warna, tipografi, breakpoint, dan status; CSS dasar hanya untuk semantik, tabel ponsel, chevron, serta dialog native.
- Logo instansi: gambar dimuat langsung oleh browser dari URL resmi SSCASN, tanpa menyimpan berkas gambar di proyek atau melalui cache optimasi server Next.js. Logo tampil di samping nama instansi pada tabel serta detail. Ukuran tetap menjaga stabilitas layout; inisial digunakan bila logo belum tersedia atau gagal dimuat. Nama instansi tetap terbaca dan menjadi identitas utama.
