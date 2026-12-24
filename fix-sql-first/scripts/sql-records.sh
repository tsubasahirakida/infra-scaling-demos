#!/bin/sh
# 実行計画と、書き込みの時間・容量を3回測って data/ に残す。
# このフォルダで docker compose up -d --wait した後に実行する
psql() { docker compose exec -T db psql -U shop "$@"; }

psql < sql/explain.sql > data/explain.txt 2>&1
for round in 1 2 3; do
  echo "##### $round 回目"
  psql < sql/insert-cost.sql 2>&1
done > data/insert-cost.txt
psql -c "SELECT pg_size_pretty(pg_table_size('products')) AS products_table_size" > data/table-size.txt
