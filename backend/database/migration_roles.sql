USE db_bisnis_sungailiat;

ALTER TABLE users
  MODIFY COLUMN role ENUM(
    'INVESTOR',
    'CUSTOMER',
    'PELANGGAN',
    'ANALYST',
    'ADMIN',
    'TATA_KOTA'
  ) NOT NULL DEFAULT 'PELANGGAN';

UPDATE users
SET role = 'PELANGGAN'
WHERE role = 'CUSTOMER';

ALTER TABLE users
  MODIFY COLUMN role ENUM(
    'PELANGGAN',
    'INVESTOR',
    'ANALYST',
    'ADMIN',
    'TATA_KOTA'
  ) NOT NULL DEFAULT 'PELANGGAN';

ALTER TABLE business_sessions
  ADD COLUMN review_note TEXT NULL AFTER score;

CREATE TABLE IF NOT EXISTS spot_favorites (
  user_id INT NOT NULL,
  spot_id INT NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, spot_id),
  CONSTRAINT fk_favorites_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_favorites_spot
    FOREIGN KEY (spot_id) REFERENCES business_spots(spot_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS rental_applications (
  application_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  spot_id INT NOT NULL,
  status ENUM('PENDING', 'APPROVED', 'REJECTED', 'ACTIVE', 'COMPLETED') NOT NULL DEFAULT 'PENDING',
  requested_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  reviewed_by INT NULL,
  reviewed_at TIMESTAMP NULL,
  CONSTRAINT fk_rental_applications_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_rental_applications_spot
    FOREIGN KEY (spot_id) REFERENCES business_spots(spot_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_rental_applications_reviewer
    FOREIGN KEY (reviewed_by) REFERENCES users(user_id)
    ON DELETE SET NULL,
  INDEX idx_rental_applications_status (status, requested_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS rental_bills (
  bill_id INT AUTO_INCREMENT PRIMARY KEY,
  application_id INT NOT NULL UNIQUE,
  amount DECIMAL(15, 2) NOT NULL,
  due_date DATE NOT NULL,
  status ENUM('UNPAID', 'AWAITING_VERIFICATION', 'PAID', 'REJECTED') NOT NULL DEFAULT 'UNPAID',
  payment_reference VARCHAR(100) NULL,
  payment_submitted_at TIMESTAMP NULL,
  paid_at TIMESTAMP NULL,
  verified_by INT NULL,
  verified_at TIMESTAMP NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_rental_bills_application
    FOREIGN KEY (application_id) REFERENCES rental_applications(application_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_rental_bills_verifier
    FOREIGN KEY (verified_by) REFERENCES users(user_id)
    ON DELETE SET NULL,
  INDEX idx_rental_bills_status (status, due_date)
) ENGINE=InnoDB;

UPDATE users
SET full_name = 'Administrator Sungailiat'
WHERE phone_number = '081122334455' AND role = 'ADMIN';

INSERT INTO users (full_name, phone_number, role)
VALUES ('Pelanggan Demo', '081234567891', 'PELANGGAN')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  role = VALUES(role);

SET @pelanggan_demo_id = (
  SELECT user_id FROM users WHERE phone_number = '081234567891' LIMIT 1
);

INSERT INTO user_credentials (user_id, username, password_hash)
VALUES (
  @pelanggan_demo_id,
  'pelanggan_demo',
  'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7'
)
ON DUPLICATE KEY UPDATE
  username = VALUES(username),
  password_hash = VALUES(password_hash);

INSERT INTO users (full_name, phone_number, role)
VALUES ('Petugas Tata Kota Sungailiat', '081122334456', 'TATA_KOTA')
ON DUPLICATE KEY UPDATE
  full_name = VALUES(full_name),
  role = VALUES(role);

SET @tata_kota_demo_id = (
  SELECT user_id FROM users WHERE phone_number = '081122334456' LIMIT 1
);

INSERT INTO user_credentials (user_id, username, password_hash)
VALUES (
  @tata_kota_demo_id,
  'tata_kota_sungailiat',
  'c6cab9aa724d92f89a0b17221a6836c4:94f1e1f234ad9083c5c3faf298152fbda58004c9185f2abcdece1e79149d4807c242af7d1ef1dad697ab4f75eaea6ee7c1d1f82729349559ef2e10d9a06598a7'
)
ON DUPLICATE KEY UPDATE
  username = VALUES(username),
  password_hash = VALUES(password_hash);
