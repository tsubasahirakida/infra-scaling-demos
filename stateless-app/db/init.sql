CREATE TABLE sessions (
  id         text PRIMARY KEY,
  user_name  text NOT NULL,
  expires_at timestamptz NOT NULL
);

-- 期限切れの行をまとめて消すときに使う
CREATE INDEX sessions_expires_idx ON sessions (expires_at);
