\echo '--- 商品一覧（第5章のインデックスあり）'
EXPLAIN (ANALYZE, COSTS OFF)
SELECT id, name, category, price, created_at FROM products
WHERE category = 'category-3'
ORDER BY created_at DESC, id DESC
LIMIT 20;

\echo '--- 売れ筋ランキング'
EXPLAIN (ANALYZE, COSTS OFF)
SELECT p.id, p.name, r.sold
FROM (
  SELECT product_id, sum(quantity)::int AS sold
  FROM order_items
  GROUP BY product_id
  ORDER BY sold DESC, product_id
  LIMIT 10
) AS r
JOIN products AS p ON p.id = r.product_id
ORDER BY r.sold DESC, p.id;
