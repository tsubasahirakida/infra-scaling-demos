CREATE TABLE orders (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    integer NOT NULL,
  status     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 仕事の表。これがキューになる
CREATE TABLE jobs (
  id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id   integer NOT NULL REFERENCES orders (id),
  status     text NOT NULL DEFAULT 'ready', -- ready / done / dead
  attempts   integer NOT NULL DEFAULT 0,    -- 取り出した回数
  run_at     timestamptz NOT NULL DEFAULT now(), -- この時刻になったら取り出せる
  created_at timestamptz NOT NULL DEFAULT now(),
  done_at    timestamptz
);
-- 終わっていない仕事だけを並べるインデックス
CREATE INDEX jobs_ready_idx ON jobs (run_at, id) WHERE status = 'ready';

-- 「このメールは送った」という印
CREATE TABLE mail_marks (
  order_id integer PRIMARY KEY
);

-- メール配信サービスの代わり。実際には送らず、受け付けた記録だけを残す
CREATE TABLE mails (
  id              bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id        integer NOT NULL,
  idempotency_key text UNIQUE,
  sent_at         timestamptz NOT NULL DEFAULT now()
);
