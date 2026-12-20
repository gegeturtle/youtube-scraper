CREATE TABLE user_sessions (
  token_hash TEXT PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX user_sessions_expiry_idx ON user_sessions(expires_at);
CREATE INDEX user_sessions_user_idx ON user_sessions(user_id);

CREATE TABLE login_attempt_windows (
  account_key TEXT PRIMARY KEY,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  attempts INTEGER NOT NULL DEFAULT 1 CHECK (attempts BETWEEN 1 AND 8)
);
