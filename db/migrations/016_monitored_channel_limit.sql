-- Preserve the oldest ten monitored sources when upgrading an installation
-- that already exceeds the new limit.
WITH ranked AS (
  SELECT youtube_channel_id,
    ROW_NUMBER() OVER (ORDER BY added_at, youtube_channel_id) AS position
  FROM followed_channels
  WHERE is_monitoring = TRUE
)
UPDATE followed_channels channel
SET is_monitoring = FALSE
FROM ranked
WHERE ranked.youtube_channel_id = channel.youtube_channel_id
  AND ranked.position > 10;

CREATE OR REPLACE FUNCTION enforce_monitored_channel_limit()
RETURNS TRIGGER AS $$
DECLARE
  monitored_count INTEGER;
BEGIN
  IF NEW.is_monitoring THEN
    PERFORM pg_advisory_xact_lock(73291, 10);
    SELECT COUNT(*) INTO monitored_count
    FROM followed_channels
    WHERE is_monitoring = TRUE
      AND youtube_channel_id <> NEW.youtube_channel_id;

    IF monitored_count >= 10 THEN
      RAISE EXCEPTION 'Only 10 channels can be actively monitored.'
        USING ERRCODE = '23514';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER followed_channels_monitored_limit
BEFORE INSERT OR UPDATE OF is_monitoring ON followed_channels
FOR EACH ROW EXECUTE FUNCTION enforce_monitored_channel_limit();
