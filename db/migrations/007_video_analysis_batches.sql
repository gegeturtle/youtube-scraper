CREATE TABLE IF NOT EXISTS video_analysis_batches (
  id BIGSERIAL PRIMARY KEY,
  fetch_run_id UUID REFERENCES channel_fetch_runs(id) ON DELETE SET NULL,
  stage VARCHAR(16) NOT NULL CHECK (stage IN ('relevance','analysis')),
  model TEXT NOT NULL,
  job_name TEXT,
  state VARCHAR(32) NOT NULL,
  request_count INTEGER NOT NULL DEFAULT 0,
  poll_count INTEGER NOT NULL DEFAULT 0,
  http_status INTEGER,
  response_text TEXT,
  error_message TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS video_analysis_batches_run_idx ON video_analysis_batches(fetch_run_id, started_at);

ALTER TABLE video_analysis_requests
  ADD COLUMN IF NOT EXISTS batch_id BIGINT REFERENCES video_analysis_batches(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS batch_key TEXT;

CREATE INDEX IF NOT EXISTS video_analysis_requests_batch_idx ON video_analysis_requests(batch_id, batch_key);
