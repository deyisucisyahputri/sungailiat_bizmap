-- Sungailiat BizMap - Data Awal (Seed Data) Kota Sungailiat, Kabupaten Bangka
-- CATATAN SPASIAL MYSQL 8.4 SRID 4326: Urutan koordinat adalah (LATITUDE LONGITUDE)
-- Jalankan setelah schema.sql atau impor langsung ke db_bisnis_sungailiat di phpMyAdmin

USE db_bisnis_sungailiat;

-- 1. Pengguna awal, termasuk akun demo pelanggan
INSERT INTO users (user_id, full_name, phone_number, role) VALUES
  (1, 'Deyi Suci Syahputri', '081234567890', 'INVESTOR'),
  (2, 'Budi Analyst', '082198765432', 'ANALYST'),
  (3, 'Admin Tata Kota Sungailiat', '081122334455', 'ADMIN'),
  (4, 'Rendra Pratama', '081345678901', 'INVESTOR'),
  (5, 'Pelanggan Demo', '081234567891', 'CUSTOMER')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  role = VALUES(role);

-- Kredensial login demo (kata sandi awal demo: bizmap2026, disimpan sebagai hash scrypt)
INSERT INTO user_credentials (user_id, username, password_hash) VALUES
  (1, 'deyi_investor', 'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7'),
  (2, 'budi_analyst', 'dae3b6026db07c798e0eb448e1351bff:42dd63c3b8bac1ddeada0f7fb25512672778b9646a0671c260247a4dc5ebe91e600f22366917abf4ae4fce6fd6a16d2976740b8c8bb31ce7904dac625e511062'),
  (3, 'admin_sungailiat', 'd1520d1b337c7f1a1a248e2ec2bc7a9a:3a099e05754da0a8495c55eff21b1f07998c0c9d2e79c4ffd00ecee493404b86de9b2c8a1004296f2e492c759f1ee1d91b8b53f4dee8e59b37f3d8489120baac'),
  (4, 'rendra_investor', '99cf341f14895f643ddc8560e0cf45e0:a867a172d20c7e3e1f93be2c65ce5e3e3cbe66e5745d524eef90814a13a55347016e79880cc97fd8751a014321f5f631e9c23d7e160321769c90d35d80a12f19'),
  (5, 'pelanggan_demo', 'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7')
ON DUPLICATE KEY UPDATE
  username = VALUES(username),
  password_hash = VALUES(password_hash);

-- 2. Empat Zona Bisnis Strategis di Kota Sungailiat (POLYGON SRID 4326: lat lng)
INSERT INTO business_zones (zone_id, zone_name, commercial_type, target_market, boundary) VALUES
  (
    1,
    'Zona Pasar Kite & Pusat Kota',
    'Retail',
    'Keluarga & Masyarakat Umum',
    ST_GeomFromText('POLYGON((-1.8595 106.1145, -1.8595 106.1225, -1.8535 106.1225, -1.8535 106.1145, -1.8595 106.1145))', 4326)
  ),
  (
    2,
    'Zona Pendidikan Sri Menanti',
    'Kuliner',
    'Pelajar & Mahasiswa',
    ST_GeomFromText('POLYGON((-1.8525 106.1080, -1.8525 106.1160, -1.8455 106.1160, -1.8455 106.1080, -1.8525 106.1080))', 4326)
  ),
  (
    3,
    'Koridor Utama Jl. Jend. Sudirman',
    'Jasa',
    'Pekerja & Pelaku Usaha',
    ST_GeomFromText('POLYGON((-1.8590 106.1235, -1.8590 106.1315, -1.8510 106.1315, -1.8510 106.1235, -1.8590 106.1235))', 4326)
  ),
  (
    4,
    'Zona Wisata Pesisir Matras & Parai',
    'Wisata',
    'Wisatawan & Keluarga',
    ST_GeomFromText('POLYGON((-1.8505 106.1340, -1.8505 106.1445, -1.8415 106.1445, -1.8415 106.1340, -1.8505 106.1340))', 4326)
  )
ON DUPLICATE KEY UPDATE
  zone_name = VALUES(zone_name),
  commercial_type = VALUES(commercial_type),
  target_market = VALUES(target_market),
  boundary = VALUES(boundary);

-- 3. Dua Belas Titik Lokasi Usaha (POINT SRID 4326: lat lng, seluruhnya di dalam poligon zona)
INSERT INTO business_spots (spot_id, zone_id, spot_code, status, location) VALUES
  (1,  1, 'SPT-001', 'AVAILABLE', ST_GeomFromText('POINT(-1.8565 106.1180)', 4326)),
  (2,  1, 'SPT-002', 'OCCUPIED',  ST_GeomFromText('POINT(-1.8550 106.1200)', 4326)),
  (3,  1, 'SPT-003', 'RESERVED',  ST_GeomFromText('POINT(-1.8580 106.1165)', 4326)),
  (4,  2, 'SPT-004', 'AVAILABLE', ST_GeomFromText('POINT(-1.8490 106.1120)', 4326)),
  (5,  2, 'SPT-005', 'AVAILABLE', ST_GeomFromText('POINT(-1.8475 106.1105)', 4326)),
  (6,  2, 'SPT-006', 'OCCUPIED',  ST_GeomFromText('POINT(-1.8505 106.1140)', 4326)),
  (7,  3, 'SPT-007', 'AVAILABLE', ST_GeomFromText('POINT(-1.8550 106.1270)', 4326)),
  (8,  3, 'SPT-008', 'RESERVED',  ST_GeomFromText('POINT(-1.8530 106.1290)', 4326)),
  (9,  3, 'SPT-009', 'OCCUPIED',  ST_GeomFromText('POINT(-1.8570 106.1255)', 4326)),
  (10, 4, 'SPT-010', 'AVAILABLE', ST_GeomFromText('POINT(-1.8460 106.1390)', 4326)),
  (11, 4, 'SPT-011', 'AVAILABLE', ST_GeomFromText('POINT(-1.8440 106.1415)', 4326)),
  (12, 4, 'SPT-012', 'RESERVED',  ST_GeomFromText('POINT(-1.8485 106.1365)', 4326))
ON DUPLICATE KEY UPDATE
  zone_id = VALUES(zone_id),
  status = VALUES(status),
  location = VALUES(location);

-- 4. Profil Investor (Investor 1 terhubung dengan user_id = 1)
INSERT INTO investors (investor_id, user_id, budget, preferred_sector) VALUES
  (1, 1, 250000000.00, 'Kuliner'),
  (2, 4, 450000000.00, 'Wisata'),
  (3, 5, 250000000.00, 'Retail')
ON DUPLICATE KEY UPDATE
  budget = VALUES(budget),
  preferred_sector = VALUES(preferred_sector);

-- 5. Empat Sesi Evaluasi Kelayakan (Analis = user_id = 2)
INSERT INTO business_sessions (session_id, user_id, investor_id, spot_id, evaluation_date, score, status) VALUES
  (1, 2, 1, 4,  '2026-10-12 09:30:00', 84.50, 'APPROVED'),
  (2, 2, 1, 1,  '2026-10-18 14:15:00', 58.00, 'PENDING'),
  (3, 2, 2, 10, '2026-10-22 11:00:00', 81.25, 'APPROVED'),
  (4, 2, 2, 9,  '2026-10-25 16:40:00', 32.00, 'REJECTED')
ON DUPLICATE KEY UPDATE
  score = VALUES(score),
  status = VALUES(status);

-- Verifikasi integritas spasial: seluruh nilai harus bernilai 1
SELECT
  s.spot_code,
  z.zone_name,
  ST_X(s.location) AS latitude,
  ST_Y(s.location) AS longitude,
  ST_Contains(z.boundary, s.location) AS inside_zone
FROM business_spots s
JOIN business_zones z ON z.zone_id = s.zone_id
ORDER BY s.spot_id;
