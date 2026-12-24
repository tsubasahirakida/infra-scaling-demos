CREATE TABLE products (
  id         integer PRIMARY KEY,
  name       text NOT NULL,
  category   text NOT NULL,
  price      integer NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE orders (
  id         integer PRIMARY KEY,
  user_id    integer NOT NULL,
  created_at timestamptz NOT NULL
);

CREATE TABLE order_items (
  order_id   integer NOT NULL REFERENCES orders (id),
  product_id integer NOT NULL REFERENCES products (id),
  quantity   integer NOT NULL,
  PRIMARY KEY (order_id, product_id)
);

-- 商品 60万行。カテゴリーは category-1 から category-20 までの20種類
INSERT INTO products (id, name, category, price, created_at)
SELECT g,
       'item ' || g,
       'category-' || (g % 20 + 1),
       100 + (g * 37) % 9900,
       timestamptz '2026-01-01 00:00:00+09' + ((g::bigint * 7919) % 600000) * interval '1 minute'
FROM generate_series(1, 600000) AS g;

-- 注文 20万件（利用者1万人が20件ずつ）と、明細を3行ずつ
INSERT INTO orders (id, user_id, created_at)
SELECT g,
       g % 10000 + 1,
       timestamptz '2026-01-01 00:00:00+09' + g * interval '1 minute'
FROM generate_series(1, 200000) AS g;

INSERT INTO order_items (order_id, product_id, quantity)
SELECT o, (o * 13 + n * 4001) % 600000 + 1, n
FROM generate_series(1, 200000) AS o,
     generate_series(1, 3) AS n;

-- 第5章で付けたインデックス
CREATE INDEX products_category_created_idx
  ON products (category, created_at DESC, id DESC);

-- 注文履歴の1本目の SQL 用
CREATE INDEX orders_user_created_idx ON orders (user_id, created_at DESC, id DESC);

VACUUM ANALYZE;

CREATE EXTENSION pg_stat_statements;
