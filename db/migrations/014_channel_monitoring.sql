ALTER TABLE followed_channels
  ADD COLUMN is_monitoring BOOLEAN NOT NULL DEFAULT TRUE;
