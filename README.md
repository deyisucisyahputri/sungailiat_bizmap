# Sungailiat BizMap

Sistem Informasi Geospasial (**GIS**) untuk menemukan, memetakan, mengevaluasi, dan menyewa lokasi bisnis strategis di **Kota Sungailiat, Kabupaten Bangka, Indonesia**.

Proyek mata kuliah Geospatial Database. Peran utama dalam sistem:

| Peran | Fungsi singkat |
| :--- | :--- |
| Pelaku Usaha (`PELAKU_USAHA`) | Mencari tempat usaha, mengevaluasi kelayakan, dan menyewa |
| Pemilik Tempat / Investor (`INVESTOR`) | Menyediakan dan mengelola tempat yang disewakan |
| Analis (`ANALYST`) | Menilai kelayakan lokasi |
| Admin (`ADMIN`) | Mengelola data, verifikasi pembayaran, biaya aplikasi |
| Tata Kota (`TATA_KOTA`) | Memantau zonasi, okupansi, dan kepadatan (baca-saja) |

## Teknologi

- **Frontend:** React (Vite) + TypeScript, Tailwind CSS, Leaflet + OpenStreetMap, Recharts
- **Backend:** Node.js + Express.js (REST API), mysql2, JWT
- **Database:** MySQL 8.4 dengan tipe spasial `POINT` / `POLYGON` (SRID 4326)
- **Lingkungan lokal:** Laragon + phpMyAdmin
- **Pembayaran:** Midtrans (membutuhkan kredensial di environment backend)

---

## 1. Struktur Direktori

```text
sungailiat_bizmap/
├── backend/
│   ├── config/
│   │   └── db.js                     # Pool mysql2 & helper WKT POINT/POLYGON SRID 4326
│   ├── controllers/
│   │   ├── authController.js         # Login, pendaftaran Pelaku Usaha/Pemilik Tempat, /me
│   │   ├── investorController.js     # Profil preferensi Pelaku Usaha & kepemilikan tempat
│   │   ├── rentalController.js       # Pengajuan sewa, persetujuan pemilik, pembayaran, biaya aplikasi
│   │   ├── sessionController.js      # Evaluasi kelayakan, rekomendasi, review analis
│   │   ├── spotController.js         # CRUD titik, ST_Contains, ST_Distance_Sphere terdekat
│   │   ├── statsController.js        # Metrik dasbor & data grafik
│   │   ├── userController.js         # CRUD pengguna + kredensial (ADMIN)
│   │   └── zoneController.js         # CRUD zona bisnis dengan ST_AsGeoJSON
│   ├── database/
│   │   ├── schema.sql                # Skema MySQL 8.4 (5 tabel inti + user_credentials)
│   │   ├── seed.sql                  # Data awal zona, tempat, pengguna, kredensial, sesi
│   │   ├── migration_roles.sql       # Tabel sewa dan favorit
│   │   ├── migration_owner_roles.sql # Peran baru, pemilik tempat, pembayaran, biaya aplikasi
│   │   └── migration_listing_fees.sql # Biaya tayang bulanan/tahunan per lapak
│   ├── middleware/
│   │   ├── auth.js                   # Verifikasi JWT & otorisasi berbasis peran
│   │   └── errorHandler.js           # Validasi input & global error handler
│   ├── routes/
│   │   ├── authRoutes.js
│   │   ├── investorRoutes.js
│   │   ├── rentalRoutes.js
│   │   ├── sessionRoutes.js
│   │   ├── spotRoutes.js
│   │   ├── statsRoutes.js
│   │   ├── userRoutes.js
│   │   └── zoneRoutes.js
│   ├── utils/
│   │   ├── feasibility.js            # Skor kelayakan otomatis (bobot 40% / 35% / 25%)
│   │   ├── password.js               # Hashing scrypt + salt acak, verifikasi timingSafeEqual
│   │   ├── response.js               # Format JSON konsisten
│   │   └── spatial.js                # Parsing GeoJSON, harga tempat, ST_X/ST_Y ke {lat, lng}
│   ├── .env.example
│   ├── package.json
│   └── server.js                     # Express REST API (port 5001)
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── AdminDashboardView.tsx
│   │   │   ├── AdminMapPickers.tsx
│   │   │   ├── AdminRentalView.tsx       # Verifikasi pembayaran & biaya aplikasi (Admin)
│   │   │   ├── AnalystPanelView.tsx
│   │   │   ├── AuthGateModal.tsx
│   │   │   ├── AuthView.tsx
│   │   │   ├── BusinessMapView.tsx
│   │   │   ├── CustomerDashboardView.tsx # Dasbor Pelaku Usaha
│   │   │   ├── FeasibilityModal.tsx
│   │   │   ├── HistoryView.tsx
│   │   │   ├── HomeView.tsx
│   │   │   ├── InvestorDashboardView.tsx # Dasbor Pemilik Tempat
│   │   │   ├── LocationBrowserView.tsx
│   │   │   ├── Navbar.tsx
│   │   │   ├── RecommendationsView.tsx
│   │   │   ├── StatusBadge.tsx
│   │   │   └── TataKotaDashboardView.tsx # Dasbor Tata Kota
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
│   └── vite.config.ts                # Dev server (port 5173) + proxy /api -> :5001
└── README.md
```

---

## 2. Pengaturan Database MySQL 8.4 (Laragon + phpMyAdmin)

1. Buka **Laragon**, klik **Start All**, dan pastikan **MySQL 8.4** berjalan di port `3306`.
2. Buka **phpMyAdmin** (`http://localhost/phpmyadmin`).
3. Impor file SQL **berurutan** (tab **Import**, atau tempel di tab **SQL**):
   1. `backend/database/schema.sql` membuat database `db_bisnis_sungailiat`, tabel, dan indeks spasial `SRID 4326`.
   2. `backend/database/seed.sql` mengisi data awal.
   3. `backend/database/migration_roles.sql` membuat tabel sewa dan favorit.
   4. `backend/database/migration_owner_roles.sql` menjalankan migrasi peran, kepemilikan tempat, pembayaran, dan akun demo Tata Kota. **Jalankan sekali saja.**
   5. `backend/database/migration_listing_fees.sql` menghubungkan biaya tayang dengan lapak. **Jalankan sekali saja.**

Jangan mengedit atau mengimpor ulang dump SQL asli untuk menerapkan perubahan peran; gunakan file migrasi.

---

## 3. Menjalankan di Laragon melalui Apache

Mode ini menyajikan frontend hasil build lewat Apache di
`http://localhost/sungailiat_bizmap/`. Node.js tetap menjalankan REST API di port
`5001`; Apache tidak dapat mengeksekusi backend Express. Laragon menjalankan API
otomatis dari Procfile, jadi tidak perlu `npm run dev`.

1. Pastikan Laragon memakai Node.js dari `C:\laragon\bin\nodejs` dan MySQL berjalan.
2. Salin `backend/.env.example` menjadi `backend/.env`, lalu isi kredensial MySQL
   dan `JWT_SECRET` lokal. **Jangan bagikan atau meng-commit file `.env`.**
3. Jalankan `npm install` di folder `backend` dan `frontend` jika belum pernah.
4. Jalankan `npm run build` di folder `frontend`. Ulangi setiap ada perubahan kode frontend.
5. Pastikan `C:\laragon\etc\apache2\alias\sungailiat_bizmap.conf` mengarah ke
   folder `frontend/dist` proyek ini.
6. Entri backend sudah ditambahkan ke `C:\laragon\usr\Procfile`. Jika lokasi
   Laragon atau proyek berbeda, sesuaikan path pada entri tersebut.
7. Klik **Stop All** lalu **Start All**, kemudian buka
   `http://localhost/sungailiat_bizmap/`.

Jika halaman terbuka tetapi data tidak muncul, periksa API di
`http://localhost:5001/api/health`, status MySQL, dan nilai `CORS_ORIGIN` pada
`backend/.env`.

---

## 4. Menjalankan untuk Pengembangan

Gunakan **dua terminal terpisah**.

### Terminal 1: Backend (port 5001)
```bash
cd backend
cp .env.example .env      # Windows PowerShell: Copy-Item .env.example .env
# Sesuaikan DB_USER, DB_PASSWORD, dan JWT_SECRET pada .env
npm install
npm run dev
```
Cek kesehatan API di `http://localhost:5001/api/health`.

### Terminal 2: Frontend (port 5173)
```bash
cd frontend
npm install
npm run dev
```
Frontend berjalan di `http://localhost:5173` dan meneruskan permintaan `/api/*` ke `http://localhost:5001`.

---

## 5. Autentikasi & Akun Demo

Login memakai kombinasi **Username**, **Nomor Telepon**, dan **Kata Sandi**. Kata sandi
di-hash dengan `crypto.scryptSync` + salt acak (verifikasi `crypto.timingSafeEqual`)
dan disimpan di tabel pendamping `user_credentials` (`user_id` FK -> `users.user_id`),
sehingga kolom asli tabel `users` tidak diubah.

> **DEMO MODE:** akun di bawah memakai kata sandi bawaan `bizmap2026` khusus untuk
> pengujian lokal. Ganti kata sandi dan `JWT_SECRET` sebelum dipakai di lingkungan produksi.

| Nama Lengkap | Username | Nomor Telepon | Kata Sandi Demo | Peran (`role`) | Hak Akses Utama |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Deyi Suci Syahputri | `deyi_investor` | `081234567890` | `bizmap2026` | `INVESTOR` | Pemilik tempat: kelola tempatnya, tinjau sewa, lihat pendapatan tempat sendiri |
| Rendra Pratama | `rendra_usaha` | `081345678901` | `bizmap2026` | `PELAKU_USAHA` | Cari/favorit tempat, ajukan evaluasi/sewa, bayar, lihat riwayat sendiri |
| Pelaku Usaha Demo | `pelaku_usaha_demo` | `081234567891` | `bizmap2026` | `PELAKU_USAHA` | Sama seperti Pelaku Usaha di atas |
| Budi Analyst | `budi_analyst` | `082198765432` | `bizmap2026` | `ANALYST` | Menilai antrean evaluasi, memberi skor/catatan, setujui/tolak |
| Admin Tata Kota Sungailiat | `admin_sungailiat` | `081122334455` | `bizmap2026` | `ADMIN` | Kelola data, verifikasi pembayaran, tetapkan biaya aplikasi |
| Petugas Tata Kota Demo | `tata_kota_demo` | `081122334456` | `bizmap2026` | `TATA_KOTA` | Dasbor zonasi, okupansi, kepadatan, peta, laporan baca-saja |

### Aturan peran

- Pilihan peran di halaman masuk hanya mencocokkan akun yang sudah ada. Pendaftaran
  publik hanya menerima **Pelaku Usaha** atau **Pemilik Tempat (Investor)**. Peran
  Analyst, Admin, dan Tata Kota dibuat oleh Admin.
- Tabel `investors` dipertahankan agar sesuai dengan skema proposal. Setelah migrasi,
  tabel ini menyimpan profil preferensi **Pelaku Usaha** (`budget`, `preferred_sector`),
  bukan profil pemilik tempat. Kepemilikan tempat ditautkan melalui kolom pemilik pada
  `business_spots`.

### Alur evaluasi, sewa, dan pembayaran

1. Pemilik tempat (investor) mendaftarkan tempat, dengan titik di dalam zona, harga, dan ukuran.
2. Pelaku Usaha mengajukan evaluasi kelayakan. Analis memberi skor dan status `APPROVED` / `REJECTED`.
3. Pengajuan sewa mensyaratkan evaluasi berstatus `APPROVED`. Pemilik menyetujui
   pengajuan, dan tempat menjadi `RESERVED` sambil menunggu pembayaran.
4. Pelaku Usaha membayar. Setelah Admin memverifikasi pembayaran, sewa aktif dan tempat menjadi `OCCUPIED`.
5. Pengajuan dikunci dalam transaksi database untuk mencegah penyewaan ganda.

### Biaya tayang lapak dan pembayaran

Admin menetapkan tarif bulanan dan tahunan lewat menu Biaya Aplikasi. Pemilik memilih
periode dan kanal pembayaran (Debit/online banking, Kredit, atau QRIS) untuk setiap
lapak. Lapak baru menjadi draf dan baru tampil setelah pembayaran Midtrans terkonfirmasi;
lapak otomatis disembunyikan saat masa tayangnya berakhir. Checkout dan notifikasi
memerlukan kredensial Midtrans di environment backend; **jangan menaruh kunci gateway
di frontend atau mengirimkannya ke repositori.** Tarif awal kosong dan harus ditetapkan
Admin sebelum pemilik dapat membayar.

---

## 6. Uji Manual per Peran

1. **Pelaku Usaha:** masuk dengan `rendra_usaha`; jelajahi peta dan tempat, favoritkan,
   ajukan evaluasi, lihat hasilnya, lalu ajukan sewa. Setelah pemilik menyetujui,
   unggah referensi dan bukti PNG/JPG/PDF maksimal 3 MB. Pastikan hanya tagihan dan
   riwayat akun tersebut yang terlihat.
2. **Penolakan akses Pelaku Usaha:** dengan token Pelaku Usaha, kirim `POST /api/spots`,
   `PUT /api/spots/:spot_id`, dan endpoint CRUD zona. Backend harus menolak dengan `403`
   walau kontrol UI dilewati.
3. **Investor:** masuk dengan `deyi_investor`; setelah Admin menetapkan tarif, tambahkan
   lapak dengan titik di dalam zona, harga, dan ukuran. Bayar biaya tayang per lapak;
   pastikan lapak baru muncul setelah Midtrans mengonfirmasi pembayaran dan tersembunyi
   ketika masa tayangnya berakhir. Pemilik hanya dapat mengaktifkan lapak dengan biaya
   tayang aktif.
4. **Analyst:** masuk dengan `budi_analyst`; beri skor dan catatan pada evaluasi tertunda,
   setujui atau tolak, dan pastikan tidak dapat mengubah tempat atau meninjau pembayaran.
5. **Admin:** masuk dengan `admin_sungailiat`; atur fee bulanan/tahunan, tinjau pengajuan,
   buka bukti pembayaran, verifikasi atau tolak. Tempat berubah menjadi `OCCUPIED` hanya
   setelah verifikasi berhasil.
6. **Tata Kota:** masuk dengan `tata_kota_demo`; periksa zonasi, okupansi, kepadatan,
   peta, dan laporan. Pastikan tidak ada data pembayaran dan permintaan mutasi ditolak.

Pengujian checkout Midtrans memerlukan kredensial gateway dan URL callback/notifikasi
yang dapat dijangkau Midtrans. Tanpa itu, alur gateway tidak dapat diuji end-to-end secara lokal.

---

## 7. Catatan Teknis Spasial MySQL 8.4 (SRID 4326)

1. **Urutan sumbu SRID 4326:** MySQL 8.x memakai urutan EPSG:4326, yaitu **`(LATITUDE LONGITUDE)`**.
   - Penulisan `POINT` wajib `ST_GeomFromText('POINT(lat lng)', 4326)`, misalnya `POINT(-1.8565 106.1180)`.
   - Pembacaan memakai `ST_X(location) AS lat` dan `ST_Y(location) AS lng`, lalu dikirim
     ke frontend sebagai `{ lat, lng }` agar penanda Leaflet tidak tertukar.
2. **Poligon zona:** backend membaca batas zona dengan `ST_AsGeoJSON(boundary, 15, 0)`
   (format GeoJSON `[lng, lat]`), lalu frontend mengonversinya menjadi `[lat, lng]`
   untuk komponen `<Polygon>` Leaflet.
3. **Validasi dan jarak:**
   - Setiap penambahan atau pembaruan titik wajib lolos `ST_Contains(boundary, location) = 1` terhadap zona induknya.
   - Pencarian 5 titik `AVAILABLE` terdekat menghitung jarak dalam meter dengan
     `ST_Distance_Sphere(s.location, ST_GeomFromText(?, 4326))`.

---

## 8. Keamanan Repositori

- File `.env`, folder `node_modules`, `dist`, dan folder unggahan bukti pembayaran tidak boleh di-commit (cek `.gitignore`).
- Hanya `.env.example` yang boleh ada di repositori.
- Ganti kata sandi demo dan `JWT_SECRET` sebelum penggunaan di luar lingkungan lokal.
