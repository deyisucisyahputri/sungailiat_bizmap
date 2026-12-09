USE db_bisnis_sungailiat;

ALTER TABLE business_spots
  ADD COLUMN requires_listing_fee TINYINT(1) NOT NULL DEFAULT 0 AFTER owner_user_id;
