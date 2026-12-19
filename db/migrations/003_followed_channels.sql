CREATE TABLE IF NOT EXISTS followed_channels (
  id BIGSERIAL PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  youtube_channel_id VARCHAR(64) NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  custom_url TEXT,
  thumbnail_url TEXT,
  subscriber_count TEXT,
  video_count TEXT,
  uploads_playlist_id VARCHAR(64),
  added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, youtube_channel_id)
);
