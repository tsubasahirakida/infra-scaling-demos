CREATE TABLE products (
  id         integer PRIMARY KEY,
  name       text NOT NULL,
  category   text NOT NULL,
  price      integer NOT NULL,
  created_at timestamptz NOT NULL
);

-- 商品 60万行。カテゴリーは category-1 から category-20 までの20種類
INSERT INTO products (id, name, category, price, created_at)
SELECT g,
       'item ' || g,
       'category-' || (g % 20 + 1),
       100 + (g * 37) % 9900,
       timestamptz '2026-01-01 00:00:00+09' + ((g::bigint * 7919) % 600000) * interval '1 minute'
FROM generate_series(1, 600000) AS g;

CREATE INDEX products_category_created_idx
  ON products (category, created_at DESC, id DESC);

VACUUM ANALYZE;
