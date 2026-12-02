# Sungailiat BizMap

Sistem Informasi Geospasial (**GIS**) untuk menemukan, memetakan, dan mengevaluasi kelayakan lokasi bisnis strategis di **Kota Sungailiat, Kabupaten Bangka, Indonesia**.

## 1. Struktur Direktori

```text
sungailiat-bizmap/
├── backend/
│   ├── config/
│   │   └── db.js                   # Pool mysql2 & helper WKT POINT/POLYGON SRID 4326
│   ├── controllers/
│   │   ├── authController.js       # Login (username + phone_number + password), Register INVESTOR, /me
│   │   ├── investorController.js   # Manajemen profil investor & kepemilikan
│   │   ├── sessionController.js    # Evaluasi kelayakan, rekomendasi, review analis
│   │   ├── spotController.js       # CRUD titik, ST_Contains, ST_Distance_Sphere terdekat
│   │   ├── statsController.js      # Metrik dasbor & data grafik Recharts
│   │   ├── userController.js       # CRUD pengguna + kredensial (ADMIN)
│   │   └── zoneController.js       # CRUD zona bisnis dengan ST_AsGeoJSON
│   ├── database/
│   │   ├── schema.sql              # Skema tabel MySQL 8.4 (5 tabel inti + user_credentials)
│   │   └── seed.sql                # Data awal 4 zona, 12 titik, 4 pengguna + kredensial scrypt, 2 investor, 4 sesi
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
4. Impor file `backend/database/seed.sql` untuk mengisi data awal Kota Sungailiat (4 zona, 12 titik bisnis, 4 pengguna, 2 investor, 4 sesi evaluasi) serta verifikasi otomatis `ST_Contains(boundary, location) = 1`.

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
| **Deyi Suci Syahputri** | `deyi_investor` | `081234567890` | `bizmap2026` | `INVESTOR` | Profil investor, rekomendasi, ajukan evaluasi kelayakan, riwayat pribadi |
| **Budi Analyst** | `budi_analyst` | `082198765432` | `bizmap2026` | `ANALYST` | Meninjau sesi `PENDING`, menyesuaikan skor (0–100), setujui/tolak lokasi |
| **Admin Tata Kota Sungailiat** | `admin_sungailiat` | `081122334455` | `bizmap2026` | `ADMIN` | Dasbor metrik & grafik, CRUD zona/titik/pengguna/investor/sesi |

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
