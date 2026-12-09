USE db_bisnis_sungailiat;

-- Existing installations started with placeholder rates; require Admin to set them.
UPDATE application_fee_settings
SET monthly_amount = 0, yearly_amount = 0
WHERE setting_id = 1 AND updated_by IS NULL;

ALTER TABLE application_subscriptions
  ADD COLUMN spot_id INT NULL AFTER user_id,
  ADD CONSTRAINT fk_application_subscriptions_spot
    FOREIGN KEY (spot_id) REFERENCES business_spots(spot_id)
    ON DELETE CASCADE,
  ADD INDEX idx_application_subscriptions_spot_status (spot_id, status, ends_at);
