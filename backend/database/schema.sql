-- Sungailiat BizMap - Skema Database MySQL 8.4 (SRID 4326)
-- Kompatibel dengan Laragon MySQL 8.4 & phpMyAdmin

CREATE DATABASE IF NOT EXISTS db_bisnis_sungailiat
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE db_bisnis_sungailiat;

CREATE TABLE IF NOT EXISTS users (
  user_id INT AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  phone_number VARCHAR(15) NOT NULL UNIQUE,
  role ENUM('INVESTOR', 'CUSTOMER', 'ANALYST', 'ADMIN') NOT NULL DEFAULT 'INVESTOR',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

ALTER TABLE users
  MODIFY COLUMN role ENUM('INVESTOR', 'CUSTOMER', 'ANALYST', 'ADMIN') NOT NULL DEFAULT 'INVESTOR';

CREATE TABLE IF NOT EXISTS business_zones (
  zone_id INT AUTO_INCREMENT PRIMARY KEY,
  zone_name VARCHAR(100) NOT NULL,
  commercial_type VARCHAR(50) NOT NULL,
  target_market VARCHAR(100) NOT NULL,
  boundary POLYGON NOT NULL SRID 4326,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  SPATIAL INDEX idx_zones_boundary (boundary)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_spots (
  spot_id INT AUTO_INCREMENT PRIMARY KEY,
  zone_id INT NOT NULL,
  spot_code VARCHAR(20) NOT NULL UNIQUE,
  status ENUM('AVAILABLE', 'OCCUPIED', 'RESERVED') NOT NULL DEFAULT 'AVAILABLE',
  location POINT NOT NULL SRID 4326,
  SPATIAL INDEX idx_spots_location (location),
  CONSTRAINT fk_spots_zone
    FOREIGN KEY (zone_id) REFERENCES business_zones(zone_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS investors (
  investor_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  budget DECIMAL(15, 2) NOT NULL,
  preferred_sector VARCHAR(50) NOT NULL,
  CONSTRAINT fk_investors_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS business_sessions (
  session_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  investor_id INT NOT NULL,
  spot_id INT NOT NULL,
  evaluation_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  score DECIMAL(5, 2) NOT NULL DEFAULT 0.00,
  status ENUM('PENDING', 'APPROVED', 'REJECTED') NOT NULL DEFAULT 'PENDING',
  CONSTRAINT fk_sessions_analyst
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE SET NULL,
  CONSTRAINT fk_sessions_investor
    FOREIGN KEY (investor_id) REFERENCES investors(investor_id)
    ON DELETE CASCADE,
  CONSTRAINT fk_sessions_spot
    FOREIGN KEY (spot_id) REFERENCES business_spots(spot_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

-- Tabel pendamping untuk autentikasi username & password ter-hash (menjaga struktur tabel users tetap asli)
CREATE TABLE IF NOT EXISTS user_credentials (
  credential_id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  username VARCHAR(50) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_credentials_user
    FOREIGN KEY (user_id) REFERENCES users(user_id)
    ON DELETE CASCADE
) ENGINE=InnoDB;
