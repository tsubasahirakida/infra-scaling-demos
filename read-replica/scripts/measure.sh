#!/bin/sh
# 読み先（primary だけ、分ける）と負荷のかけ方を変えて、3回ずつ測る。全部で10分ほど。
# このフォルダで docker compose up -d --build --wait した後に実行する
K6="${K6:-k6}"
PROJECT=read-replica
. scripts/guard.sh
mkdir -p results

run() { # run <名前> <RANKING_FROM> <RATE（0 は8人で送り続ける）> <round>
  name="$1-$4"
  for try in 1 2 3 4 5 6; do
    RANKING_FROM=$2 docker compose up -d --wait 2>/dev/null
    # 前の試験の行列を持ち越さないように、起動し直す
    RANKING_FROM=$2 docker compose restart app 2>/dev/null
    RANKING_FROM=$2 docker compose up -d --wait 2>/dev/null
    sleep 3
    # 負荷の半ばの、各コンテナの CPU（どこが詰まっているかを見る）
    (sleep 18 && docker stats --no-stream --format '{{.Name}} {{.CPUPerc}}' |
      grep "^$PROJECT-" >"results/$name.cpu") &
    cpu=$!
    printf '%s: ' "$name"
    ok=0
    guarded "$name" "$K6" run --quiet -e RATE="$3" -e OUT="results/$name.json" k6/ranking.js 2>/dev/null || ok=1
    wait "$cpu"
    [ "$ok" = 0 ] && return
    sleep 30
  done
  echo "give up: $name"
  exit 1
}

for round in 1 2 3; do
  run primary-max primary 0 "$round"
  run split-max split 0 "$round"
  run primary-rate primary 20 "$round"
  run split-rate split 20 "$round"
done
