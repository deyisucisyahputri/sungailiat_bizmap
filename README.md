# Sungailiat BizMap

Sistem Informasi Geospasial (**GIS**) untuk menemukan, memetakan, dan mengevaluasi kelayakan lokasi bisnis strategis di **Kota Sungailiat, Kabupaten Bangka, Indonesia**.

## 1. Struktur Direktori

```text
sungailiat-bizmap/
├── backend/
│   ├── config/
│   │   └── db.js                   # Pool mysql2 & helper WKT POINT/POLYGON SRID 4326
│   ├── controllers/
│   │   ├── authController.js       # Login, pendaftaran Pelaku Usaha/Pemilik Tempat, /me
│   │   ├── investorController.js   # Profil preferensi Pelaku Usaha & kepemilikan tempat
│   │   ├── sessionController.js    # Evaluasi kelayakan, rekomendasi, review analis
│   │   ├── spotController.js       # CRUD titik, ST_Contains, ST_Distance_Sphere terdekat
│   │   ├── statsController.js      # Metrik dasbor & data grafik Recharts
│   │   ├── userController.js       # CRUD pengguna + kredensial (ADMIN)
│   │   └── zoneController.js       # CRUD zona bisnis dengan ST_AsGeoJSON
│   ├── database/
│   │   ├── schema.sql              # Skema tabel MySQL 8.4 (5 tabel inti + user_credentials)
│   │   ├── seed.sql                # Data awal zona, tempat, pengguna, kredensial, dan sesi
│   │   └── migration_owner_roles.sql # Migrasi peran, pemilik tempat, sewa, dan biaya aplikasi
│   ├── middleware/
│   │   ├── auth.js                 # Verifikasi JWT & otorisasi berbasis peran
│   │   └── errorHandler.js         # Validasi input & global error handler
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── investorRoutes.js
│   │   ├── sessionRoutes.js
│   │   ├── spotRoutes.js
│   │   ├── statsRoutes.js
│   │   ├── userRoutes.js
│   │   └── zoneRoutes.js
│   ├── utils/
│   │   ├── feasibility.js          # Perhitungan skor kelayakan otomatis (40% / 35% / 25%)
│   │   ├── password.js             # Hashing scrypt + salt acak & verifikasi timingSafeEqual
│   │   ├── response.js             # Format JSON konsisten
│   │   └── spatial.js              # Parsing GeoJSON, harga kios/lapak, konversi ST_X/ST_Y ke {lat, lng}
│   ├── .env.example
│   ├── package.json
│   └── server.js                   # Express REST API (port 5001)
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AdminDashboardView.tsx
│   │   │   ├── AdminMapPickers.tsx
│   │   │   ├── AnalystPanelView.tsx
│   │   │   ├── AuthGateModal.tsx
│   │   │   ├── AuthView.tsx
│   │   │   ├── BusinessMapView.tsx
│   │   │   ├── FeasibilityModal.tsx
│   │   │   ├── HistoryView.tsx
│   │   │   ├── HomeView.tsx
│   │   │   ├── LocationBrowserView.tsx
│   │   │   ├── Navbar.tsx
│   │   │   ├── RecommendationsView.tsx
│   │   │   └── StatusBadge.tsx
│   │   ├── context/
│   │   │   └── AuthContext.tsx
│   │   ├── services/
│   │   │   └── api.ts
│   │   ├── types/
│   │   │   └── index.ts
│   │   ├── utils/
│   │   │   └── formatters.ts
│   │   ├── App.tsx
│   │   ├── index.css
│   │   └── main.tsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.ts              # Vite dev server (port 5173) + proxy /api -> :5001
└── README.md
```

---

## 2. Pengaturan Database MySQL 8.4 (Laragon + phpMyAdmin)

1. Buka **Laragon** lalu klik **Start All** (pastikan layanan **MySQL 8.4** berjalan pada port `3306`).
2. Buka **phpMyAdmin** (melalui tombol *Database* di Laragon atau `http://localhost/phpmyadmin`).
3. Impor file `backend/database/schema.sql` terlebih dahulu (atau jalankan di tab **SQL**) untuk membuat database `db_bisnis_sungailiat` beserta indeks spasial `SRID 4326`.
4. Impor file `backend/database/seed.sql` untuk mengisi data awal, lalu jalankan
   `backend/database/migration_roles.sql` (membuat tabel sewa/favorit yang lama),
   kemudian `backend/database/migration_owner_roles.sql` **sekali**.
   Migrasi memindahkan akun lama, menambah kolom kepemilikan tempat dan pembayaran,
   serta membuat akun demo Tata Kota. Jangan mengedit atau mengimpor ulang dump SQL
   asli untuk menerapkan perubahan peran.

---

## 3. Menjalankan di Laragon melalui Apache

Mode ini menyajikan frontend hasil build lewat Apache di
`http://localhost/sungailiat_bizmap/`. Node.js tetap menjalankan REST API di port
`5001`; Apache sendiri tidak dapat mengeksekusi backend Express. Laragon akan
menjalankan API otomatis dari Procfile, jadi tidak perlu menjalankan `npm run dev`.

1. Pastikan Laragon memakai Node.js dari `C:\laragon\bin\nodejs` dan MySQL berjalan.
2. Salin `backend/.env.example` menjadi `backend/.env`, lalu isi kredensial MySQL
   dan `JWT_SECRET` lokal. Jangan bagikan file `.env`.
3. Jika belum pernah dipasang, jalankan `npm install` di folder `backend` dan
   `frontend`.
4. Jalankan `npm run build` dari folder `frontend`. Ulangi langkah ini setiap
   kali ada perubahan kode frontend.
5. Pastikan file
   `C:\laragon\etc\apache2\alias\sungailiat_bizmap.conf` mengarah ke folder
   `frontend/dist` proyek ini. Konfigurasi alias tersebut menyajikan build pada
   URL di atas.
6. Entri backend Sungailiat BizMap sudah ditambahkan ke `C:\laragon\usr\Procfile`
   agar API berjalan otomatis saat Laragon dimulai. Jika lokasi Laragon/proyek
   berbeda, sesuaikan path pada entri tersebut.
7. Jika Laragon sedang berjalan, klik **Stop All** lalu **Start All** agar Apache
   memuat alias baru dan Procfile memulai API. Setelah itu buka
   `http://localhost/sungailiat_bizmap/`. Database tetap dapat dikelola di
   `http://localhost/phpmyadmin`.

Jika halaman terbuka tetapi data tidak muncul, periksa API di
`http://localhost:5001/api/health`, status MySQL, dan nilai `CORS_ORIGIN` pada
`backend/.env`.

## 4. Cara Menjalankan Backend & Frontend untuk Pengembangan

### Terminal 1 — Backend (Port 5001)
```bash
cd backend
cp .env.example .env
# Sesuaikan DB_USER, DB_PASSWORD, dan JWT_SECRET pada file .env
npm install
npm run dev
```
Backend berjalan di `http://localhost:5001` (cek kesehatan di `http://localhost:5001/api/health`).

### Terminal 2 — Frontend (Port 5173)
```bash
cd frontend
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173` dan otomatis meneruskan permintaan `/api/*` ke `http://localhost:5001`.

---

## 5. Autentikasi & Akun Demo

Autentikasi menggunakan kombinasi **Username**, **Nomor Telepon**, dan **Kata Sandi** yang di-hash dengan `crypto.scryptSync` + salt acak (verifikasi `crypto.timingSafeEqual`) serta disimpan pada tabel pendamping `user_credentials` (`user_id` FK -> `users.user_id`) tanpa mengubah kolom asli tabel `users`.

> **DEMO MODE**: Akun demo di bawah menggunakan kata sandi bawaan `bizmap2026` khusus untuk pengujian lokal. Segera ganti kata sandi dan `JWT_SECRET` sebelum digunakan di lingkungan produksi.

| Nama Lengkap | Username | Nomor Telepon | Kata Sandi Demo | Peran (`role`) | Hak Akses Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Deyi Suci Syahputri** | `deyi_investor` | `081234567890` | `bizmap2026` | `INVESTOR` | Pemilik tempat; mengelola tempatnya, tinjau sewa, lihat pendapatan tempat sendiri |
| **Rendra Pratama** | `rendra_usaha` | `081345678901` | `bizmap2026` | `PELAKU_USAHA` | Cari/favorit tempat, ajukan evaluasi/sewa, bayar dan lihat riwayat sendiri |
| **Pelaku Usaha Demo** | `pelaku_usaha_demo` | `081234567891` | `bizmap2026` | `PELAKU_USAHA` | Cari/favorit tempat, ajukan evaluasi/sewa, bayar dan lihat riwayat sendiri |
| **Budi Analyst** | `budi_analyst` | `082198765432` | `bizmap2026` | `ANALYST` | Menilai antrean evaluasi, memberi skor/catatan, setujui/tolak |
| **Admin Tata Kota Sungailiat** | `admin_sungailiat` | `081122334455` | `bizmap2026` | `ADMIN` | Kelola data, verifikasi pembayaran, tetapkan biaya aplikasi |
| **Petugas Tata Kota Demo** | `tata_kota_demo` | `081122334456` | `bizmap2026` | `TATA_KOTA` | Dasbor zonasi, okupansi, kepadatan, peta dan laporan baca-saja |

### Peran, migrasi, dan alur sewa

- Pilihan peran pada halaman masuk hanya mencocokkan akun yang sudah ada; pendaftaran
  publik hanya menerima **Pelaku Usaha** atau **Pemilik Tempat (Investor)**. Peran
  Analyst, Admin, dan Tata Kota dibuat oleh Admin.
- Tabel `investors` dipertahankan agar sesuai dengan skema proposal. Setelah migrasi,
  tabel ini menyimpan profil preferensi **Pelaku Usaha** (`budget` dan
  `preferred_sector`), bukan profil pemilik tempat.
- Jalankan kedua file migrasi setelah `schema.sql` dan `seed.sql`, berurutan seperti
  di atas. File schema/seed asli tidak perlu diubah. Migrasi baru menautkan tempat
  seed ke akun demo Deyi sebagai pemilik.
- Pengajuan sewa mensyaratkan evaluasi berstatus `APPROVED`. Investor pemilik
  menyetujui pengajuan; tempat menjadi `RESERVED` sambil menunggu pembayaran. Setelah
  Admin memverifikasi pembayaran, sewa aktif dan tempat `OCCUPIED`. Pengajuan dikunci
  dalam transaksi database untuk mencegah penyewaan ganda.
- Fee aplikasi bulanan/tahunan ditetapkan Admin. Investor memilih periode dan kanal
  Debit/online banking, Kredit, atau QRIS; checkout/notifikasi memerlukan kredensial
  Midtrans di environment backend. Jangan menaruh kunci gateway di frontend atau
  mengirimkannya ke repositori. Nilai awal yang dimasukkan migrasi: **Rp300.000/bulan**
  dan **Rp1.000.000/tahun**; Admin dapat mengubahnya dari menu Biaya Aplikasi.

### Uji manual per peran

1. **Pelaku Usaha** — masuk dengan `rendra_usaha`; jelajahi peta/tempat, favoritkan,
   ajukan evaluasi, lihat hasilnya, lalu ajukan sewa. Setelah pemilik menyetujui,
   unggah referensi dan bukti PNG/JPG/PDF maksimal 3 MB. Pastikan hanya tagihan dan
   riwayat akun tersebut yang terlihat.
2. **Penolakan akses Pelaku Usaha** — dengan token Pelaku Usaha, kirim `POST /api/spots`
   atau `PUT /api/spots/:spot_id` dan endpoint CRUD zona. Backend harus menolak
   permintaan dengan `403`, walau kontrol UI dilewati.
3. **Investor** — masuk dengan `deyi_investor`; tambahkan tempat dengan titik di dalam
   zona dan harga/ukuran, ubah atau nonaktifkan tempat miliknya. Pastikan tempat lain
   tak dapat diubah, lalu tinjau pengajuan dan ringkasan tempatnya.
4. **Analyst** — masuk dengan `budi_analyst`; beri skor/catatan pada evaluasi tertunda,
   setujui/tolak, dan pastikan tidak dapat mengubah tempat atau meninjau pembayaran.
5. **Admin** — masuk dengan `admin_sungailiat`; atur fee bulanan/tahunan, tinjau
   pengajuan, buka bukti pembayaran, verifikasi/tolak, dan pastikan tempat berubah
   menjadi `OCCUPIED` hanya setelah verifikasi berhasil.
6. **Tata Kota** — masuk dengan `tata_kota_demo`; periksa zonasi, okupansi, kepadatan,
   peta, dan laporan. Pastikan tidak ada data pembayaran dan permintaan mutasi
   ditolak.

Pengujian checkout Midtrans memerlukan kredensial gateway dan URL callback/notifikasi
yang dapat dijangkau Midtrans. Tanpa itu, alur terkait gateway tidak dapat diuji
end-to-end secara lokal.

---

## 6. Catatan Teknis Spasial MySQL 8.4 (SRID 4326)

1. **Urutan Sumbu `SRID 4326` di MySQL 8.4**:
   - MySQL 8.x menggunakan urutan sumbu EPSG:4326 yaitu **`(LATITUDE LONGITUDE)`**.
   - Penulisan `POINT` wajib menggunakan format `ST_GeomFromText('POINT(lat lng)', 4326)`, misalnya `POINT(-1.8565 106.1180)`.
   - Pembacaan koordinat menggunakan `ST_X(location) AS lat` dan `ST_Y(location) AS lng`, lalu dikirim ke frontend sebagai `{ lat, lng }` agar penanda Leaflet tidak tertukar.
2. **Poligon Zona (`ST_AsGeoJSON`)**:
   - Backend membaca batas zona menggunakan `ST_AsGeoJSON(boundary, 15, 0)` (format GeoJSON `[lng, lat]`) dan frontend mengonversinya kembali menjadi `[lat, lng]` untuk komponen `<Polygon>` Leaflet.
3. **Validasi & Jarak Spasial**:
   - Setiap penambahan atau pembaruan titik wajib lolos `ST_Contains(boundary, location) = 1` terhadap zona induknya.
   - Pencarian 5 titik `AVAILABLE` terdekat menghitung jarak permukaan bumi dalam meter menggunakan `ST_Distance_Sphere(s.location, ST_GeomFromText(?, 4326))`.
