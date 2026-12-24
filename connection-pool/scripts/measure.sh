#!/bin/sh
# 台数、プール、決済を待つ場所、PgBouncer の有無を変えて、3回ずつ測る。全部で20分ほど。
# このフォルダで docker compose up -d --build --wait した後に実行する
K6="${K6:-k6}"
mkdir -p results

run() { # run <名前> <台数> <PGPOOL_MAX> <PAY_OUTSIDE_TX> <DB_HOST> <DB_PORT> <round>
  PGPOOL_MAX=$3 PAY_OUTSIDE_TX=$4 DB_HOST=$5 DB_PORT=$6 \
    docker compose up -d --wait --scale app="$2" 2>/dev/null
  # 前の試験の接続と、ログを持ち越さないように起動し直す
  docker compose restart app pgbouncer 2>/dev/null
  sleep 5
  name="$1-$7"
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  # 負荷の前に開いた1本の接続で数える（接続が足りなくなっても数え続けられる）
  docker compose exec -T db psql -U shop -At < sql/watch.sql > "results/$name.conn" 2>&1 &
  printf '%s: ' "$name"
  "$K6" run --quiet -e OUT="results/$name.json" k6/orders.js 2>/dev/null
  wait
  docker compose logs app --no-log-prefix --since "$since" | grep 'db error' | sort | uniq -c > "results/$name.errors"
}

for round in 1 2 3; do
  run 4x10-intx 4 10 0 db 5432 "$round"
  run 12x10-intx 12 10 0 db 5432 "$round"
  run 12x7-intx 12 7 0 db 5432 "$round"
  run 12x7-outside 12 7 1 db 5432 "$round"
  run 12x10-outside 12 10 1 db 5432 "$round"
  run 12x10-outside-bouncer 12 10 1 pgbouncer 6432 "$round"
  run 12x10-intx-bouncer 12 10 0 pgbouncer 6432 "$round"
done
