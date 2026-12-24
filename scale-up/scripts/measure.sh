#!/bin/sh
# アプリの大きさ（CPU の上限、コア、プロセス数）を変えて、毎秒返せる件数を3回ずつ測る。
# このフォルダで docker compose up -d --build --wait した後に実行する。全部で15分ほど。
# 別の場所の k6 を使うときは K6=/path/to/k6 を付ける
K6="${K6:-k6}"
mkdir -p results

run() { # run <target> <rate> <cpus> <cpuset> <processes> <round>
  APP_CPUS=$3 APP_CPUSET=$4 WEB_CONCURRENCY=$5 docker compose up -d --wait app 2>/dev/null
  name="$1-cpu$3-p$5-$6"
  # 試験の途中で、コンテナの CPU を記録する
  (
    sleep 25
    docker compose ps -q | xargs docker stats --no-stream --format '{{.Name}},{{.CPUPerc}}'
  ) > "results/$name.cpu" &
  printf '%s: ' "$name"
  "$K6" run --quiet -e TARGET="$1" -e RATE="$2" -e OUT="results/$name.json" k6/capacity.js 2>/dev/null
  wait
}

# 条件を順に一巡してから、次の回に進む（時間帯による偏りを散らすため）
for round in 1 2 3; do
  run similar 600 0.5 1 1 "$round"
  run similar 600 1.0 1 1 "$round"
  run similar 600 2.0 1,2 1 "$round"
  run similar 600 2.0 1,2 2 "$round"
  run list 10000 0.5 1 1 "$round"
  run list 10000 1.0 1 1 "$round"
  run list 10000 2.0 1,2 2 "$round"
done
