CREATE TABLE IF NOT EXISTS channel_fetch_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  channel_id VARCHAR(64) NOT NULL REFERENCES followed_channels(youtube_channel_id) ON DELETE CASCADE,
  workflow_run_id TEXT,
  status VARCHAR(16) NOT NULL CHECK (status IN ('pending','running','completed','failed')),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  window_start TIMESTAMPTZ NOT NULL,
  videos_stored INTEGER NOT NULL DEFAULT 0,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS channel_fetch_runs_channel_started_idx ON channel_fetch_runs(channel_id, started_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS channel_fetch_runs_one_active_idx ON channel_fetch_runs(channel_id) WHERE status IN ('pending','running');

CREATE TABLE IF NOT EXISTS raw_videos (
  video_id VARCHAR(32) PRIMARY KEY,
  channel_id VARCHAR(64) NOT NULL REFERENCES followed_channels(youtube_channel_id) ON DELETE CASCADE,
  published_at TIMESTAMPTZ NOT NULL,
  raw_data JSONB NOT NULL,
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS raw_videos_channel_published_idx ON raw_videos(channel_id, published_at DESC);

CREATE TABLE IF NOT EXISTS youtube_request_logs (
  id BIGSERIAL PRIMARY KEY,
  run_id UUID NOT NULL REFERENCES channel_fetch_runs(id) ON DELETE CASCADE,
  requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  request_url TEXT NOT NULL,
  response_status INTEGER,
  error_message TEXT
);
CREATE INDEX IF NOT EXISTS youtube_request_logs_run_idx ON youtube_request_logs(run_id, requested_at);
