ALTER TABLE raw_videos
  ADD COLUMN view_count BIGINT,
  ADD COLUMN like_count BIGINT,
  ADD COLUMN comment_count BIGINT;

UPDATE raw_videos
SET view_count = CASE
      WHEN raw_data #>> '{statistics,viewCount}' ~ '^[0-9]+$'
        THEN (raw_data #>> '{statistics,viewCount}')::bigint
    END,
    like_count = CASE
      WHEN raw_data #>> '{statistics,likeCount}' ~ '^[0-9]+$'
        THEN (raw_data #>> '{statistics,likeCount}')::bigint
    END,
    comment_count = CASE
      WHEN raw_data #>> '{statistics,commentCount}' ~ '^[0-9]+$'
        THEN (raw_data #>> '{statistics,commentCount}')::bigint
    END;
