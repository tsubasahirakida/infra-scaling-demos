#!/bin/sh
# 負荷をかけている途中で、app1 を止めて、起動し直す。
# 使い方: sh scripts/replace.sh <結果のファイル> [POST|GET]
# DEREGISTER=1 を付けると、止める前に nginx の振り分け先から外す
K6="${K6:-k6}"
mkdir -p results

# nginx の設定の app1 の行を書き換えて、読み直させる
set_app1() { # set_app1 <置き換える前> <置き換えた後>
  docker compose exec -T lb sed -i "s/$1/$2/" /etc/nginx/nginx.conf
  docker compose exec -T lb nginx -s reload
}

"$K6" run --quiet -e METHOD="${2:-POST}" -e OUT="$1" k6/orders.js &
load=$!
sleep 10
if [ "$DEREGISTER" = 1 ]; then
  echo "remove app1 from lb"
  set_app1 'app1:8080 max' 'app1:8080 down max'
  sleep 2 # 振り分け済みのリクエストが終わるのを待つ
fi
echo "stop app1"
start=$(date +%s)
docker compose stop app1
echo "stopped in $(($(date +%s) - start))s"
sleep 3
echo "start app1"
docker compose start app1
if [ "$DEREGISTER" = 1 ]; then
  sleep 3 # 起動を待ってから、振り分け先に戻す
  set_app1 'app1:8080 down max' 'app1:8080 max'
  echo "add app1 to lb"
fi
wait $load
