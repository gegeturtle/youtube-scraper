DROP INDEX IF EXISTS video_analysis_requests_batch_idx;

ALTER TABLE video_analysis_requests
  DROP COLUMN IF EXISTS batch_id,
  DROP COLUMN IF EXISTS batch_key;

DROP TABLE IF EXISTS video_analysis_batches;
