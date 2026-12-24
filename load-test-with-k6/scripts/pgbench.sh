#!/bin/sh
# CPU の割り当て方で、一覧の SQL の処理量がどう変わるかを pgbench で測る。
# このフォルダで docker compose up -d --wait した後に実行する
# 使い方: sh scripts/pgbench.sh | tee data/pgbench.txt
db=$(docker compose ps -q db)
docker compose exec -T db sh -c 'cat > /tmp/list.sql' <<'SQL'
\set c random(1, 20)
SELECT id, name, category, price, created_at FROM products WHERE category = 'category-' || :c ORDER BY created_at DESC, id DESC LIMIT 20;
SQL

run() {
  for round in 1 2 3; do
    for clients in 1 10; do
      tps=$(docker compose exec -T db pgbench -n -U shop -M extended -f /tmp/list.sql \
        -c "$clients" -j 2 -T 10 shop 2>&1 | awk '/^tps/ {printf "%.1f", $3}')
      echo "$1 round=$round clients=$clients tps=$tps"
    done
  done
}

run 'cpus=1.0 cpuset=0'
docker update --cpuset-cpus 0-3 "$db" >/dev/null
run 'cpus=1.0 only'
docker update --cpuset-cpus 0 "$db" >/dev/null
