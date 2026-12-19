ALTER TABLE daily_ranking_summaries
  ADD COLUMN content TEXT;

ALTER TABLE video_analysis_requests
  ALTER COLUMN video_id DROP NOT NULL,
  ALTER COLUMN stage TYPE VARCHAR(32),
  ADD COLUMN daily_ranking_summary_id BIGINT REFERENCES daily_ranking_summaries(id) ON DELETE CASCADE;

ALTER TABLE video_analysis_requests
  DROP CONSTRAINT video_analysis_requests_stage_check,
  ADD CONSTRAINT video_analysis_requests_stage_check
    CHECK (stage IN ('relevance', 'analysis', 'daily_summary_source', 'daily_summary_synthesis'));

CREATE INDEX video_analysis_requests_daily_summary_idx
  ON video_analysis_requests(daily_ranking_summary_id, started_at);
