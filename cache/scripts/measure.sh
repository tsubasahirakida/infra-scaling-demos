#!/bin/sh
# キャッシュの有無、まとめ方、Valkey の停止を変えて、3回ずつ測る。全部で30分ほど。
# このフォルダで docker compose up -d --build --wait した後に実行する
K6="${K6:-k6}"
mkdir -p results

run() { # run <名前> <CACHE> <LIST_CACHE> <TARGET> <RATE> <Valkey を止めるか 0/1> <round>
  name="$1-$7"
  CACHE=$2 LIST_CACHE=$3 docker compose up -d --wait 2>/dev/null
  # 前の試験の行列やメモリ上の状態を持ち越さないように、起動し直す
  CACHE=$2 LIST_CACHE=$3 docker compose restart app 2>/dev/null
  CACHE=$2 LIST_CACHE=$3 docker compose up -d --wait 2>/dev/null
  docker compose exec -T valkey valkey-cli FLUSHALL >/dev/null
  docker compose exec -T valkey valkey-cli CONFIG RESETSTAT >/dev/null
  docker compose exec -T db psql -U shop -qAt -c 'SELECT pg_stat_statements_reset()' >/dev/null
  if [ "$6" = 1 ]; then docker compose stop valkey 2>/dev/null; fi
  sleep 3
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  printf '%s: ' "$name"
  "$K6" run --quiet --out json="results/$name.points" \
    -e OUT="results/$name.json" -e TARGET="$4" -e RATE="$5" k6/load.js 2>/dev/null
  docker compose logs app -t --no-log-prefix --since "$since" >"results/$name.log"
  # 実際に DB で実行した SQL の回数と、Valkey の当たり外れ
  docker compose exec -T db psql -U shop -qAt <sql/calls.sql >"results/$name.calls"
  if [ "$6" = 1 ]; then
    : >"results/$name.stats"
    docker compose up -d --wait valkey 2>/dev/null
  else
    docker compose exec -T valkey valkey-cli INFO stats >"results/$name.stats"
  fi
}

for round in 1 2 3; do
  run ranking-off off 0 ranking 100 0 "$round"
  run ranking-on on 0 ranking 100 0 "$round"
  run ranking-coalesce coalesce 0 ranking 100 0 "$round"
  run ranking-on-down on 0 ranking 100 1 "$round"
  run ranking-coalesce-down coalesce 0 ranking 100 1 "$round"
  run list-off coalesce 0 list 100 0 "$round"
  run list-on coalesce 1 list 100 0 "$round"
  run list-off-2000 coalesce 0 list 2000 0 "$round"
  run list-on-2000 coalesce 1 list 2000 0 "$round"
done
