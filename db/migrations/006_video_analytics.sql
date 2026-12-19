CREATE TABLE IF NOT EXISTS video_analyses (
  video_id VARCHAR(32) PRIMARY KEY REFERENCES raw_videos(video_id) ON DELETE CASCADE,
  status VARCHAR(24) NOT NULL CHECK (status IN ('checking','excluded','unavailable','eligible','analyzing','completed','failed')),
  developer_relevant BOOLEAN,
  transcript_available BOOLEAN,
  gate_reason TEXT,
  transcript_evidence JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary TEXT,
  key_points JSONB NOT NULL DEFAULT '[]'::jsonb,
  mentioned_products JSONB NOT NULL DEFAULT '[]'::jsonb,
  topic_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  model TEXT,
  failure_stage VARCHAR(16) CHECK (failure_stage IN ('relevance','analysis')),
  error_message TEXT,
  checked_at TIMESTAMPTZ,
  analyzed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS video_analyses_status_updated_idx ON video_analyses(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS video_analysis_requests (
  id BIGSERIAL PRIMARY KEY,
  video_id VARCHAR(32) NOT NULL REFERENCES raw_videos(video_id) ON DELETE CASCADE,
  fetch_run_id UUID REFERENCES channel_fetch_runs(id) ON DELETE SET NULL,
  stage VARCHAR(16) NOT NULL CHECK (stage IN ('relevance','analysis')),
  model TEXT NOT NULL,
  prompt TEXT NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('running','succeeded','failed')),
  http_status INTEGER,
  response_text TEXT,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS video_analysis_requests_video_idx ON video_analysis_requests(video_id, started_at);
CREATE INDEX IF NOT EXISTS video_analysis_requests_run_idx ON video_analysis_requests(fetch_run_id, started_at);
