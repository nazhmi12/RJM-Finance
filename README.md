# RJM Finance — CV Rizky Jaya Mandiri

Aplikasi pencatatan keuangan sederhana dengan React + Vite + Supabase.

## Fitur
- Dashboard ringkasan uang masuk, uang keluar, saldo bersih, dan total piutang.
- Catat pemasukan dan pengeluaran.
- Catat piutang tanpa menganggapnya sebagai uang masuk.
- Catat pembayaran piutang sebagian atau penuh. Setiap pembayaran otomatis menjadi transaksi pemasukan dan mengurangi sisa piutang.
- Riwayat transaksi dan laporan bulanan.
- Data demo lokal jika Supabase belum dikonfigurasi.

## Menjalankan aplikasi
1. Install Node.js versi LTS.
2. Ekstrak project, lalu jalankan:
   ```bash
   npm install
   ```
3. Salin `.env.example` menjadi `.env` lalu isi URL dan anon key dari Supabase.
4. Jalankan SQL pada `supabase/schema.sql` melalui Supabase Dashboard → SQL Editor.
5. Jalankan:
   ```bash
   npm run dev
   ```

## Catatan penting Supabase
- Gunakan **anon/public key**, jangan pernah menaruh `service_role` key di frontend.
- Schema menggunakan RLS. Untuk tahap awal, kebijakan mengizinkan akses bagi pengguna yang sudah login.
- Buat akun pengguna melalui Supabase Authentication → Users, lalu login menggunakan form aplikasi.
- Untuk penggunaan multi-user/produksi, tambahkan kolom `owner_id` dan kebijakan RLS per pengguna/perusahaan.

## Struktur folder
- `src/components/` komponen UI terpisah.
- `src/pages/` halaman dashboard, transaksi, piutang, laporan.
- `src/lib/` koneksi Supabase dan fungsi data.
- `src/utils/` format rupiah dan tanggal.
- `supabase/schema.sql` struktur database, indeks, dan RLS.

## Aturan pencatatan
Penjualan yang belum dibayar disimpan sebagai `receivables`, bukan sebagai pemasukan. Saat pembayaran dicatat, aplikasi membuat transaksi `income` sebesar nominal yang dibayar dan memperbarui `paid_amount` serta `status` piutang. Pembayaran sebagian didukung.
