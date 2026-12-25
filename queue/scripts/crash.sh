#!/bin/sh
# ワーカーを仕事の途中で止めて、メールが何通になるかを条件ごとに確かめる
set -eu

for case in 'none after-send' 'mark after-mark' 'mark after-send' 'key after-send'; do
  set -- $case
  DEDUPE=$1 CRASH=$2 docker compose up -d --wait --scale worker=1
  docker compose exec -T db psql -U shop -q -v ON_ERROR_STOP=1 <sql/reset.sql
  # この Compose プロジェクトの app にだけ注文を送る
  docker compose exec -T app node --input-type=module - <<'JS'
for (let order = 0; order < 5; order++) {
  const response = await fetch('http://127.0.0.1:8080/orders', { method: 'POST' })
  if (!response.ok) throw new Error(`注文に失敗しました: HTTP ${response.status}`)
  await response.arrayBuffer()
}
JS
  # 止まった仕事は、LEASE_SECONDS（5秒）の後にもう一度取り出される
  sleep 10
  echo "--- DEDUPE=$1 CRASH=$2"
  docker compose exec -T db psql -U shop -v ON_ERROR_STOP=1 <sql/mails.sql
done
docker compose up -d --wait --scale worker=1
