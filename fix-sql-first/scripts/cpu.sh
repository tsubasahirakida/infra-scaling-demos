#!/bin/sh
# このデモのコンテナの CPU % を10回記録する。負荷をかけている間に実行する
# 使い方: sh scripts/cpu.sh results/cpu-list-1.csv
: > "$1"
for _ in 1 2 3 4 5 6 7 8 9 10; do
  docker compose ps -q | xargs docker stats --no-stream --format '{{.Name}},{{.CPUPerc}}' >> "$1"
  sleep 1
done
