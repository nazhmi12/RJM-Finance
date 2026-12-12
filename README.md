# RJM Finance — CV Rizky Jaya Mandiri

Aplikasi pencatatan keuangan sederhana dengan React + Vite + Supabase.

## Fitur
- Dashboard ringkasan uang masuk, uang keluar, saldo bersih, dan total piutang.
- Catat pemasukan dan pengeluaran.
- Catat piutang tanpa menganggapnya sebagai uang masuk.
- Catat pembayaran piutang sebagian atau penuh. Setiap pembayaran otomatis menjadi transaksi pemasukan dan mengurangi sisa piutang.
- Riwayat transaksi dan laporan bulanan, bisa di-export ke Excel (.xlsx) berdesain dengan logo perusahaan.
- Log aktivitas khusus admin untuk perubahan transaksi, piutang, invoice, dan akses anggota.
- Admin memakai username/password dan dapat mengelola akun Admin/Karyawan lain. Akun Superadmin utama dilindungi dari perubahan oleh Admin biasa.
- Data demo lokal jika Supabase belum dikonfigurasi.
- Invoice dengan pratinjau siap cetak.
- Mode terang dan gelap, tersimpan per browser dan mengikuti pengaturan perangkat secara default.
- Bursa Harga Ayam: harga harian resmi dari Panel Harga Badan Pangan Nasional (ayam hidup, daging ayam, telur), grafik 30 hari, dan harga per provinsi.
- Grafik arus kas dengan titik emoji ayam yang berjalan mengikuti kursor.
- Halaman login dengan video animasi dan logo CV Rizky Jaya Mandiri.

Riwayat perubahan lengkap ada di [CHANGELOG.md](CHANGELOG.md).

## Menjalankan aplikasi
1. Install Node.js versi LTS.
2. Ekstrak project, lalu jalankan:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env` lalu isi URL dan publishable key dari Supabase.
4. Untuk database baru, jalankan `supabase/schema.sql` melalui Supabase Dashboard → SQL Editor. Untuk database lama, jalankan semua file di `supabase/migrations/` berdasarkan urutan nama.
5. Untuk mode demo lokal tanpa Supabase:
   ```bash
   npm run dev
   ```

## Catatan penting Supabase
- Gunakan **publishable/anon key** pada frontend. Jangan pernah menaruh `service_role` key pada variabel `VITE_*` atau source browser.
- Schema menggunakan RLS dan hanya ada satu perusahaan, CV Rizky Jaya Mandiri. Nonaktifkan public signups di Supabase Auth; user pertama yang dibuat dari Dashboard menjadi Superadmin. Admin dapat mempromosikan beberapa akun lain menjadi Admin.
- Migrasi `20261203_single_admin_rjm.sql` menyatukan data perusahaan lama ke RJM dan mengubah akun Admin lama menjadi Karyawan. Jalankan satu kali pada database lama.
- Jika migrasi tersebut sudah dijalankan, jalankan ulang versi terbaru `20261203_single_admin_service_role.sql`. File ini mengaktifkan reset password, penghapusan akun non-Superadmin dengan riwayat keuangan tetap tersimpan, pengaturan role Admin/Karyawan, dan perlindungan Superadmin utama. Tidak ada tabel baru; nama pembuat transaksi yang terkait akun terhapus akan dikosongkan.
- Untuk membuat Admin, di Supabase Dashboard → Authentication → Users pilih **Add user**. Gunakan email `superadmin@rjm.local` agar login bisa memakai username `superadmin`, lalu tetapkan password. Akun pertama otomatis menjadi Admin; setelah itu Admin membuat akun Karyawan dari halaman Tim.
- Deploy melalui Vercel, lalu atur variabel server-only `SUPABASE_URL` dan `SUPABASE_SERVICE_ROLE_KEY`. Jangan awali variabel server dengan `VITE_` atau menaruh service role key di browser.
- Jika menjalankan lokal dengan Supabase aktif, gunakan Vercel CLI (`vercel dev`) agar endpoint `/api/*` ikut berjalan. `npm run dev` hanya menjalankan Vite dan cocok untuk mode demo lokal. Halaman Bursa Harga Ayam mengambil data langsung dari Bapanas lewat browser, jadi ikut berjalan di `npm run dev` (butuh koneksi dari Indonesia).
- URL aplikasi selalu menampilkan halaman login. Admin login memakai username (alamat internal `username@rjm.local`) atau email; Karyawan login memakai email dan password.
- Akun Admin menggunakan alias internal `username@rjm.local` untuk autentikasi Supabase; tidak memerlukan Gmail dan tidak menerima email.
- Mode tanpa kredensial Supabase hanya menyimpan data lokal pada browser/perangkat tersebut, bukan sinkronisasi antar pengguna.

## Mode gelap
Warna mode gelap dibuat otomatis dari `src/styles.css`. Setiap kali warna di file itu diubah, jalankan:
```bash
npm run theme:dark
```
Perintah ini memperbarui `src/theme-dark.generated.css` (jangan diedit manual). Penyesuaian manual mode gelap ditulis di `src/theme.css`.

## Struktur folder
- `src/components/` komponen UI terpisah.
- `src/pages/` halaman dashboard, transaksi, piutang, laporan.
- `src/lib/` koneksi Supabase dan fungsi data.
- `src/utils/` format rupiah dan tanggal.
- `supabase/schema.sql` struktur database, indeks, dan RLS.
- `api/` endpoint server untuk pembuatan dan pengelolaan akun Karyawan.
- `public/brand/` logo dan favicon; `public/media/` video dan poster halaman login.
- `scripts/gen-dark-theme.mjs` generator warna mode gelap.

## Aturan pencatatan
Penjualan yang belum dibayar disimpan sebagai `receivables`, bukan sebagai pemasukan. Saat pembayaran dicatat, aplikasi membuat transaksi `income` sebesar nominal yang dibayar dan memperbarui `paid_amount` serta `status` piutang. Pembayaran sebagian didukung.
