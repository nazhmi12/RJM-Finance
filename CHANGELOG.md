# Catatan Update — RJM Finance

Semua perubahan penting pada aplikasi dicatat di sini, dari yang terbaru.

## 12 Desember 2026

### Bursa Harga Ayam
- Menu baru **Bursa Harga Ayam** untuk semua pengguna.
- Harga resmi harian dari Panel Harga Badan Pangan Nasional (Bapanas): Ayam Ras Pedaging Hidup (tingkat peternak), Daging Ayam Ras, dan Telur Ayam Ras (tingkat konsumen).
- Ticker harga berjalan, kartu harga dengan perubahan dari kemarin (▲▼ Rp dan %).
- Grafik 7, 14, atau 30 hari: rata-rata nasional, provinsi pilihan, dan garis harga acuan pemerintah.
- Status harga nasional dibanding harga acuan, plus selisih harga daging ayam vs ayam hidup.
- Tabel harga per provinsi, diurutkan dari termahal, dengan selisih terhadap rata-rata nasional dan status dari Bapanas. Provinsi pilihan tersimpan di browser.
- Data diambil langsung oleh browser dari API publik Panel Harga Bapanas (server Bapanas menolak IP di luar Indonesia, jadi server Vercel tidak bisa dipakai sebagai perantara). Harga hari yang sudah lewat disimpan di localStorage browser, sehingga aman dari batas 60 permintaan per menit milik Bapanas. Tidak perlu tabel database baru.
- CSP `connect-src` ditambah `https://api-panelhargav2.badanpangan.go.id`.
- Kode: `src/pages/Bursa.jsx`, `src/lib/bursa.js`.

## 11 Desember 2026

### Export laporan ke Excel dengan desain dan logo
- Tombol **Export CSV** diganti menjadi **Export Excel (.xlsx)** di halaman Laporan, Uang Masuk, dan Uang Keluar.
- File Excel memakai desain RJM: header hijau dengan logo CV Rizky Jaya Mandiri, periode laporan, dan waktu cetak.
- Kotak ringkasan berwarna: uang masuk, uang keluar, saldo bersih, dan sisa piutang.
- Tabel rincian transaksi dengan format Rupiah, tanggal berbahasa Indonesia, baris belang, kolom uang masuk dan keluar terpisah, baris total, filter, dan header yang tetap terlihat saat di-scroll.
- Laporan punya sheet kedua **Per Kategori** berisi pemasukan dan pengeluaran per kategori beserta porsinya.
- Siap cetak di kertas A4: lebar pas satu halaman, header tabel diulang di tiap halaman, dan nomor halaman di footer.
- Export Uang Masuk/Keluar mengikuti filter yang sedang aktif (kategori, metode, pencarian).
- Library ExcelJS hanya diunduh saat tombol export ditekan, jadi halaman lain tidak bertambah berat.
- Kode: `src/utils/exportExcel.js`.

### Grafik arus kas: ayam jalan mengikuti kursor
- Titik-titik grafik Arus kas di Dashboard kini memakai emoji: 🐓 untuk uang masuk dan 🍗 untuk uang keluar. Legend grafik ikut memakai emoji yang sama.
- Saat kursor digerakkan di atas grafik, 🐓 berjalan mulus di sepanjang garis uang masuk dan menghadap ke arah geraknya. 🍗 ikut berjalan di garis uang keluar. Di HP, ayam pindah ke titik yang disentuh.
- Tooltip digeser ke samping agar tidak menutupi ayam.
- Komponen: `src/components/ChartWalker.jsx`.

### Mode terang dan gelap
- Tombol ☀️/🌙 tersedia di topbar dashboard dan di pojok kanan atas halaman login.
- Pilihan tema tersimpan di browser. Jika belum pernah memilih, tema otomatis mengikuti pengaturan perangkat.
- Tema dipasang sebelum aplikasi tampil (`public/theme-init.js`), jadi tidak ada kedipan putih saat membuka dalam mode gelap.
- Lembar invoice untuk dicetak tetap berwarna terang.
- Warna mode gelap dibuat otomatis dari `src/styles.css` oleh `scripts/gen-dark-theme.mjs` dan disimpan di `src/theme-dark.generated.css`. Penyesuaian manual ada di `src/theme.css`.
- **Penting:** setiap kali warna di `src/styles.css` diubah, jalankan `npm run theme:dark` agar versi gelapnya ikut diperbarui.

### Logo CV Rizky Jaya Mandiri
- Logo resmi dirapikan menjadi lingkaran dengan latar transparan (`public/brand/`).
- Logo dipakai di halaman login, sidebar, header invoice (termasuk saat dicetak), favicon tab browser, dan ikon home screen iPhone.

### Desain ulang halaman login
- Layout layar terbagi dua penuh dari atas ke bawah: panel hijau brand di kiri berisi logo, video, dan tagline; panel putih di kanan berisi form login.
- Di HP, panel hijau menjadi header ringkas di atas form.

### Video animasi di halaman login
- Video animasi ayam potong diputar otomatis tanpa suara dan berulang (`public/media/login-ayam.mp4`).
- Ukuran video dikompres dari 65 MB menjadi sekitar 4 MB (720p) agar ringan dibuka.
- Gambar cadangan (`login-ayam.jpg`) tampil selama video dimuat dan untuk pengguna yang mematikan animasi di perangkatnya.

## 5 Desember 2026

### Invoice, log aktivitas, dan pengelolaan tim
- Halaman **Invoicing**: buat invoice dan lihat pratinjau sebelum dicetak atau disalin.
- Halaman **Log Aktivitas** (khusus admin): riwayat perubahan transaksi, piutang, invoice, dan akses anggota.
- Pengelolaan akun Admin/Karyawan lewat endpoint server `api/team-members` yang memakai service role key di sisi server saja.
- Migrasi database baru di `supabase/migrations/`: invoice, log aktivitas, penguatan keamanan produksi, dan satu admin untuk RJM.
- Konfigurasi Vercel (`vercel.json`) dan security header (`public/_headers`).
