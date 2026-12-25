#!/bin/sh
# 同期とキューの応答時間（毎秒20件）と、滞留（毎秒10件を60秒、30秒目にワーカーを増やす）を3回ずつ測る。
# このフォルダで docker compose up -d --build --wait した後に実行する。全部で10分ほど
K6="${K6:-k6}"
mkdir -p results

reset() { # reset <MAIL> ：ワーカー1つの状態に戻し、表を空にする
  MAIL=$1 docker compose up -d --wait --scale worker=1 2>/dev/null
  docker compose exec -T db psql -U shop -q <sql/reset.sql
  MAIL=$1 docker compose restart app worker 2>/dev/null
  MAIL=$1 docker compose up -d --wait --scale worker=1 2>/dev/null
  sleep 3
}

api() { # api <MAIL> <round> ：毎秒20件を30秒
  reset "$1"
  printf '%s-%s: ' "$1" "$2"
  "$K6" run --quiet -e OUT="results/$1-$2.json" -e RATE=20 k6/orders.js 2>/dev/null
  # 負荷が終わった直後の、終わっていない仕事の数
  docker compose exec -T db psql -U shop -qAt <sql/backlog.sql >"results/$1-$2.backlog"
}

backlog() { # backlog <round> ：毎秒10件を60秒。30秒目にワーカーを1つから6つにする
  reset queue
  docker compose exec -T db psql -U shop -qAt <sql/watch.sql >"results/backlog-$1.watch" &
  watcher=$!
  date +%s >"results/backlog-$1.start"
  printf 'backlog-%s: ' "$1"
  "$K6" run --quiet -e OUT="results/backlog-$1.json" -e RATE=10 -e SECONDS=60 k6/orders.js 2>/dev/null &
  load=$!
  sleep 30
  date +%s >"results/backlog-$1.scale"
  docker compose up -d --no-recreate --scale worker=6 2>/dev/null
  wait $load $watcher
}

for round in ${ROUNDS:-1 2 3}; do
  api sync "$round"
  api queue "$round"
  backlog "$round"
done
