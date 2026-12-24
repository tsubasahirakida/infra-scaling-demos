#!/bin/sh
# 止め方を変えて、入れ替え中の失敗の数を3回ずつ測る。全部で12分ほど。
# このフォルダで docker compose up -d --build --wait した後に実行する
mkdir -p results

run() { # run <名前> <SHUTDOWN> <DRAIN_DELAY_MS> <METHOD> <round> [外すなら1]
  SHUTDOWN=$2 DRAIN_DELAY_MS=$3 docker compose up -d --wait 2>/dev/null
  # 前の試験で「失敗した台」とされた記録と、書き換えた設定を元に戻す
  docker compose restart lb 2>/dev/null
  sleep 2
  name="$1-$5"
  echo "== $name"
  since=$(date -u +%Y-%m-%dT%H:%M:%SZ)
  DEREGISTER="$6" sh scripts/replace.sh "results/$name.json" "$4"
  docker compose logs lb --no-log-prefix --since "$since" | grep -E 'upstream_status|\[error\]' > "results/$name.lb"
}

for round in 1 2 3; do
  run none none 0 POST "$round"
  run immediate immediate 0 POST "$round"
  run immediate-get immediate 0 GET "$round"
  run graceful graceful 5000 POST "$round"
  # 先に振り分け先から外してから止める（アプリの中の待ちは要らない）
  run deregister graceful 0 POST "$round" 1
done
