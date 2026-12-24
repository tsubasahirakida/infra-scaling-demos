-- インデックスの付け方を3通りにして、一覧の SQL の実行計画を比べる。
-- 使い方: docker compose exec -T db psql -U shop < sql/explain.sql
\set query 'SELECT id, name, category, price, created_at FROM products WHERE category = ''category-3'' ORDER BY created_at DESC, id DESC LIMIT 20'
DROP INDEX IF EXISTS products_category_idx, products_category_created_idx;

\echo '=== 1. インデックスなし'
EXPLAIN (ANALYZE) :query \g /dev/null
EXPLAIN (ANALYZE) :query;

CREATE INDEX products_category_idx ON products (category);
ANALYZE products;
\echo '=== 2. category だけ'
EXPLAIN (ANALYZE) :query \g /dev/null
EXPLAIN (ANALYZE) :query;
DROP INDEX products_category_idx;

CREATE INDEX products_category_created_idx
  ON products (category, created_at DESC, id DESC);
ANALYZE products;
\echo '=== 3. category と並び順の複合インデックス'
EXPLAIN (ANALYZE) :query \g /dev/null
EXPLAIN (ANALYZE) :query;
DROP INDEX products_category_created_idx;
