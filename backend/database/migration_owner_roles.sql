USE db_bisnis_sungailiat;

-- Keep both old and new values available while existing account roles are migrated.
ALTER TABLE users
  MODIFY COLUMN role ENUM(
    'INVESTOR',
    'CUSTOMER',
    'PELANGGAN',
    'PELAKU_USAHA',
    'ANALYST',
    'ADMIN',
    'TATA_KOTA'
  ) NOT NULL DEFAULT 'PELAKU_USAHA';

UPDATE users
SET role = 'PELAKU_USAHA'
WHERE role IN ('CUSTOMER', 'PELANGGAN');

-- The original demo Investor accounts represented business seekers. Keep Deyi as the
-- demo place owner and convert Rendra to a second business seeker.
UPDATE users
SET role = 'PELAKU_USAHA', full_name = 'Rendra Pratama'
WHERE phone_number = '081345678901';

UPDATE users
SET full_name = 'Pelaku Usaha Demo', role = 'PELAKU_USAHA'
WHERE phone_number = '081234567891';

ALTER TABLE users
  MODIFY COLUMN role ENUM(
    'PELAKU_USAHA',
    'INVESTOR',
    'ANALYST',
    'ADMIN',
    'TATA_KOTA'
  ) NOT NULL DEFAULT 'PELAKU_USAHA';

UPDATE user_credentials
SET username = 'rendra_usaha'
WHERE username = 'rendra_investor';

UPDATE user_credentials
SET username = 'pelaku_usaha_demo'
WHERE username = 'pelanggan_demo';

INSERT INTO users (full_name, phone_number, role)
VALUES ('Petugas Tata Kota Demo', '081122334456', 'TATA_KOTA')
ON DUPLICATE KEY UPDATE full_name = VALUES(full_name), role = VALUES(role);

INSERT INTO user_credentials (user_id, username, password_hash)
SELECT user_id, 'tata_kota_demo',
       'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7'
FROM users
WHERE phone_number = '081122334456'
ON DUPLICATE KEY UPDATE username = VALUES(username), password_hash = VALUES(password_hash);

-- The legacy investors table is retained for proposal-schema compatibility and now
-- stores Pelaku Usaha preference profiles.
INSERT INTO investors (user_id, budget, preferred_sector)
SELECT u.user_id, 0, 'Kuliner'
FROM users u
WHERE u.role = 'PELAKU_USAHA'
  AND NOT EXISTS (SELECT 1 FROM investors i WHERE i.user_id = u.user_id);

ALTER TABLE business_spots
  ADD COLUMN owner_user_id INT NULL AFTER zone_id,
  ADD COLUMN name VARCHAR(100) NULL AFTER spot_code,
  ADD COLUMN address VARCHAR(255) NULL AFTER name,
  ADD COLUMN price DECIMAL(15, 2) NULL AFTER address,
  ADD COLUMN size DECIMAL(10, 2) NULL AFTER price,
  ADD COLUMN description TEXT NULL AFTER size,
  MODIFY COLUMN status ENUM('AVAILABLE', 'OCCUPIED', 'RESERVED', 'INACTIVE')
    NOT NULL DEFAULT 'AVAILABLE';

UPDATE business_spots
SET name = COALESCE(name, CASE spot_code
      WHEN 'SPT-001' THEN 'Kios Pasar Utama'
      WHEN 'SPT-002' THEN 'Kios Blok Depan'
      WHEN 'SPT-003' THEN 'Lapak Retail Tengah'
      WHEN 'SPT-004' THEN 'Lapak Kuliner Kampus'
      WHEN 'SPT-005' THEN 'Kios Kafe Sri Menanti'
      WHEN 'SPT-006' THEN 'Lapak Pujasera Pelajar'
      WHEN 'SPT-007' THEN 'Kios Ruko Sudirman'
      WHEN 'SPT-008' THEN 'Kios Layanan Jasa'
      WHEN 'SPT-009' THEN 'Ruko Koridor Utama'
      WHEN 'SPT-010' THEN 'Paviliun Kuliner Pantai'
      WHEN 'SPT-011' THEN 'Kios Suvenir Wisata'
      WHEN 'SPT-012' THEN 'Lapak Tepi Pantai Matras'
      ELSE spot_code
    END),
    address = COALESCE(address, (
      SELECT CONCAT(z.zone_name, ' - ', business_spots.spot_code)
      FROM business_zones z WHERE z.zone_id = business_spots.zone_id
    )),
    price = COALESCE(price, CASE spot_code
      WHEN 'SPT-001' THEN 2200000 WHEN 'SPT-002' THEN 2800000
      WHEN 'SPT-003' THEN 1450000 WHEN 'SPT-004' THEN 1600000
      WHEN 'SPT-005' THEN 2100000 WHEN 'SPT-006' THEN 1400000
      WHEN 'SPT-007' THEN 3800000 WHEN 'SPT-008' THEN 3100000
      WHEN 'SPT-009' THEN 4500000 WHEN 'SPT-010' THEN 2600000
      WHEN 'SPT-011' THEN 1950000 WHEN 'SPT-012' THEN 1700000
      ELSE 2000000
    END),
    size = COALESCE(size, CASE spot_code
      WHEN 'SPT-001' THEN 12 WHEN 'SPT-002' THEN 16
      WHEN 'SPT-003' THEN 7.5 WHEN 'SPT-004' THEN 9
      WHEN 'SPT-005' THEN 14 WHEN 'SPT-006' THEN 7.5
      WHEN 'SPT-007' THEN 24 WHEN 'SPT-008' THEN 17.5
      WHEN 'SPT-009' THEN 32 WHEN 'SPT-010' THEN 16
      WHEN 'SPT-011' THEN 12 WHEN 'SPT-012' THEN 9
      ELSE NULL
    END);

-- All seeded properties belong to the single INVESTOR demo account (Deyi).
UPDATE business_spots s
JOIN users owner ON owner.phone_number = '081234567890'
SET s.owner_user_id = owner.user_id
WHERE s.owner_user_id IS NULL;

ALTER TABLE business_spots
  ADD CONSTRAINT fk_business_spots_owner
    FOREIGN KEY (owner_user_id) REFERENCES users(user_id)
    ON DELETE SET NULL;

-- Preserve old sessions and separate the applicant from the assigned analyst.
ALTER TABLE business_sessions
  ADD COLUMN requester_user_id INT NULL AFTER user_id;

UPDATE business_sessions bs
JOIN investors i ON i.investor_id = bs.investor_id
SET bs.requester_user_id = i.user_id
WHERE bs.requester_user_id IS NULL;

-- Legacy session rows linked to Deyi's old preference profile are reassigned to the
-- existing Pelaku Usaha demo account before that old profile is removed.
UPDATE business_sessions bs
JOIN users old_applicant ON old_applicant.user_id = bs.requester_user_id
JOIN users replacement ON replacement.phone_number = '081234567891'
JOIN investors replacement_profile ON replacement_profile.user_id = replacement.user_id
SET bs.requester_user_id = replacement.user_id,
    bs.investor_id = replacement_profile.investor_id
WHERE old_applicant.phone_number = '081234567890';

DELETE i
FROM investors i
JOIN users u ON u.user_id = i.user_id
WHERE u.role <> 'PELAKU_USAHA';

ALTER TABLE business_sessions
  MODIFY COLUMN requester_user_id INT NOT NULL,
  ADD CONSTRAINT fk_sessions_requester
    FOREIGN KEY (requester_user_id) REFERENCES users(user_id)
    ON DELETE CASCADE;

ALTER TABLE rental_applications
  ADD COLUMN duration_months TINYINT UNSIGNED NOT NULL DEFAULT 1 AFTER spot_id,
  ADD COLUMN starts_at TIMESTAMP NULL AFTER reviewed_at,
  ADD COLUMN ends_at TIMESTAMP NULL AFTER starts_at,
  ADD INDEX idx_rental_applications_end (status, ends_at, spot_id);

ALTER TABLE rental_bills
  ADD COLUMN payment_proof_data MEDIUMBLOB NULL,
  ADD COLUMN payment_proof_mime VARCHAR(50) NULL,
  ADD COLUMN payment_proof_name VARCHAR(255) NULL;

CREATE TABLE IF NOT EXISTS application_fee_settings (
  setting_id TINYINT NOT NULL PRIMARY KEY,
  monthly_amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
  yearly_amount DECIMAL(15, 2) NOT NULL DEFAULT 0,
  updated_by INT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_application_fee_updated_by
    FOREIGN KEY (updated_by) REFERENCES users(user_id)
    ON DELETE SET NULL
) ENGINE=InnoDB;

INSERT INTO application_fee_settings (setting_id, monthly_amount, yearly_amount)
VALUES (1, 300000, 1000000)
ON DUPLICATE KEY UPDATE
  monthly_amount = VALUES(monthly_amount),
  yearly_amount = VALUES(yearly_amount);

CREATE TABLE IF NOT EXISTS application_subscriptions (
  subscription_id BIGINT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  billing_period ENUM('MONTHLY', 'YEARLY') NOT NULL,
  amount DECIMAL(15, 2) NOT NULL,
  order_id VARCHAR(64) NOT NULL UNIQUE,
  payment_method ENUM('DEBIT', 'CREDIT', 'QRIS') NOT NULL,
  status ENUM('PENDING', 'ACTIVE', 'EXPIRED', 'FAILED') NOT NULL DEFAULT 'PENDING',
  midtrans_token VARCHAR(255) NULL,
  redirect_url TEXT NULL,
  transaction_id VARCHAR(100) NULL,
  starts_at TIMESTAMP NULL,
  ends_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_application_subscriptions_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE,
  INDEX idx_application_subscriptions_user_status (user_id, status, ends_at)
) ENGINE=InnoDB;
