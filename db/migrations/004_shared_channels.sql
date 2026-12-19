ALTER TABLE followed_channels
  DROP CONSTRAINT IF EXISTS followed_channels_user_id_youtube_channel_id_key;

ALTER TABLE followed_channels
  DROP COLUMN IF EXISTS user_id;

CREATE UNIQUE INDEX IF NOT EXISTS followed_channels_youtube_channel_id_key
  ON followed_channels (youtube_channel_id);
