# Catatan Update — RJM Finance

Semua perubahan penting pada aplikasi dicatat di sini, dari yang terbaru.

## 11 Desember 2026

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
