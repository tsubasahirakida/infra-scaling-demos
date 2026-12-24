-- インデックスの数で、書き込みの時間と容量がどう変わるかを測る。
-- products は変えず、同じ形の表を作って20万行ずつ入れる
\set ON_ERROR_STOP on
DROP TABLE IF EXISTS bench_pk, bench_one, bench_all;
CREATE TABLE bench_pk (LIKE products, PRIMARY KEY (id));
CREATE TABLE bench_one (LIKE products, PRIMARY KEY (id));
CREATE TABLE bench_all (LIKE products, PRIMARY KEY (id));
CREATE INDEX ON bench_one (category, created_at DESC, id DESC);
CREATE INDEX ON bench_all (category, created_at DESC, id DESC);
CREATE INDEX ON bench_all (name);
CREATE INDEX ON bench_all (category);
CREATE INDEX ON bench_all (price);
CREATE INDEX ON bench_all (created_at);
\timing on
\echo '=== 主キーだけ'
INSERT INTO bench_pk SELECT * FROM products WHERE id <= 200000;
\echo '=== 主キー + 一覧用の1つ'
INSERT INTO bench_one SELECT * FROM products WHERE id <= 200000;
\echo '=== 主キー + 5つ'
INSERT INTO bench_all SELECT * FROM products WHERE id <= 200000;
\timing off
SELECT relname AS table,
       pg_size_pretty(pg_table_size(oid)) AS table_size,
       pg_size_pretty(pg_indexes_size(oid)) AS index_size
FROM pg_class
WHERE relname IN ('bench_pk', 'bench_one', 'bench_all')
ORDER BY pg_indexes_size(oid);
DROP TABLE bench_pk, bench_one, bench_all;
