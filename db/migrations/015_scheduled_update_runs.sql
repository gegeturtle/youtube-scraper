CREATE TABLE scheduled_update_runs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source VARCHAR(16) NOT NULL CHECK (source IN ('scheduled', 'mock')),
  execution_id TEXT UNIQUE,
  workflow_run_id TEXT,
  scheduled_at TIMESTAMPTZ,
  status VARCHAR(16) NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'partial', 'failed')),
  current_stage VARCHAR(32) NOT NULL DEFAULT 'starting',
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  summary_id BIGINT REFERENCES daily_ranking_summaries(id) ON DELETE SET NULL,
  error_message TEXT
);
CREATE INDEX scheduled_update_runs_started_idx ON scheduled_update_runs(started_at DESC);

CREATE TABLE scheduled_update_channel_runs (
  id BIGSERIAL PRIMARY KEY,
  scheduled_run_id UUID NOT NULL REFERENCES scheduled_update_runs(id) ON DELETE CASCADE,
  channel_id VARCHAR(64),
  channel_title TEXT NOT NULL,
  fetch_run_id UUID REFERENCES channel_fetch_runs(id) ON DELETE SET NULL,
  workflow_run_id TEXT,
  status VARCHAR(16) NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'skipped')),
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  error_message TEXT
);
CREATE INDEX scheduled_update_channel_runs_parent_idx ON scheduled_update_channel_runs(scheduled_run_id, id);
