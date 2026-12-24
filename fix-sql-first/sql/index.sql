-- 動いている DB に、書き込みを止めずに付ける。
-- トランザクションの中では実行できない
CREATE INDEX CONCURRENTLY products_category_created_idx
  ON products (category, created_at DESC, id DESC);
ANALYZE products;
