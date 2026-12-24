CREATE TABLE orders (
  id         integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id    integer NOT NULL,
  status     text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- アプリ用のユーザー。管理者（SUPERUSER）にはしない
CREATE ROLE shop_app LOGIN PASSWORD 'shop_app'; -- 手元のデモ専用
GRANT SELECT, INSERT, UPDATE ON orders TO shop_app;
