# EMS 2027 — React + MySQL lokal

Aplikasi terhubung ke database MySQL/MariaDB menggunakan struktur `database.sql`. Data tidak lagi disimpan di localStorage. Backend menyediakan login, sesi, pemeriksaan peran, validasi, dan transaksi database.

## Menjalankan di komputer ini

1. Pastikan **MySQL di XAMPP** aktif.
2. Buka terminal di folder proyek dan jalankan:

```powershell
npm run dev
```

Buka **http://localhost:5173**. Perintah ini menyiapkan database secara otomatis, lalu menjalankan React dan backend bersamaan. Hentikan dengan Ctrl+C.

Dependency sudah diinstal. Untuk komputer baru, gunakan Node.js 22+ kemudian `npm install` dan salin `.env.example` menjadi `.env` sebelum menjalankan.

## Akun lokal

Masuk sebagai **Admin Marketing** dengan username **admin**. Password awal untuk instalasi baru adalah **Admin123!**.

Buat RFE dari menu **RFE Management** dengan kode purchaser **PUR01**. Buka **Estimator Workspace** untuk mengisi harga dan menyelesaikan estimasi. Buka **Quotation & PO** untuk mencatat quotation, PO, dan status. Seluruh proses memakai sesi yang sama.

Akun lama tersimpan sebagai referensi riwayat. Akses login aplikasi hanya tersedia untuk Administrator.

## Database

Konfigurasi tersimpan di `.env`: host `127.0.0.1`, port `3306`, user `root`, password kosong, database `ems2026`, sesuai XAMPP lokal yang terdeteksi. Database sudah dibuat dan dapat diperiksa melalui phpMyAdmin atau klien MySQL.

`npm run db:setup` mengimpor tabel dan view dari `database.sql`, menambahkan kolom password dan tabel sesi, serta membuat akun lokal apabila belum tersedia. Setup dapat dijalankan ulang tanpa menghapus isi tabel. Password akun yang sudah ada tidak direset.

Tabel mencakup users, clients, contacts, products, rfes, rfe_items, estimates, estimate_items, quotations, quotation_items, purchase_orders, status_history, dan sessions. Simpan cadangan menggunakan fitur Export phpMyAdmin.

## Build dan menjalankan hasil build

```powershell
npm run build
npm start
```

Buka **http://localhost:3001**. Backend menyajikan hasil build React dan API pada alamat yang sama.

## Docker Compose deployment

Deployment memakai dua image: Express API dan Nginx untuk frontend. MySQL harus sudah berjalan pada Docker network eksternal `mysql_default`.

1. Buat network sekali saja bila belum ada:

```powershell
docker network create mysql_default
```

2. Salin `backend/.env.example` menjadi `backend/.env`, lalu isi `DB_HOST` dengan nama container MySQL pada network tersebut serta kredensial database deployment. Gunakan nama service/container MySQL di network `mysql_default`.
3. Buat file `.env` di root untuk tag image:

```env
BACKEND_IMAGE=ems-backend:latest
FRONTEND_IMAGE=ems-frontend:latest
```

4. Build dan jalankan:

```powershell
docker compose up -d --build
```

Frontend Nginx tersedia pada `http://localhost:5302`. Backend API tersedia pada `http://localhost:5301`. Nginx meneruskan `/api` ke container backend. Jangan jalankan `npm run db:seed` pada deployment production.

## Pengujian

`npm test` menguji login, penolakan akses, validasi item, rollback transaksi duplikat, serta alur RFE → estimasi → quotation/PO pada database uji terpisah. Database uji dihapus setelah pengujian. User database perlu izin membuat dan menghapus database untuk menjalankan tes.

Saat ini UI mendukung satu estimasi dan quotation per RFE. Dari bagian Referensi RFE, unggah beberapa file atau pilih folder dengan subfolder saat membuat RFE maupun dari detail RFE. Lampiran disimpan di database dan dapat diunduh setelah login. Batasnya 100 file per RFE, 8 MB per file, dan 40 MB total. Link folder eksternal tetap didukung. Akun bawaan dan konfigurasi root ditujukan untuk penggunaan lokal; konfigurasi deployment publik belum disiapkan.

## Data dummy

Jalankan `npm run db:seed` untuk menambahkan 12 RFE demo (`RFE-900001` sampai `RFE-900012`), 6 customer fiktif, dan 24 item. Variasi mencakup menunggu estimator, estimasi berjalan, siap quotation, quotation terkirim, DONE dengan PO, NO QUOTE, dan CLOSE. Referensi drawing berupa contoh teks/URL, bukan berkas.

Perintah ini menggunakan transaksi dan melewati nomor RFE yang sudah ada, sehingga bisa dijalankan ulang tanpa menggandakan data atau mengubah record yang sudah ada. Data dummy tidak otomatis diisi saat aplikasi dijalankan.

## Pengaturan akun

Panel akun menyediakan tombol Ganti password dan Keluar. Perubahan password memerlukan password saat ini dan mengeluarkan sesi lain.

Harga dan diskon tidak diisi Marketing saat membuat RFE. RFE baru selalu memiliki harga nol; Estimator mengisi harga per item di Detail pada Estimator Workspace. Estimasi selesai memerlukan harga positif, kecuali DT Estimate NQ. Harga dikunci setelah quotation terbit.
