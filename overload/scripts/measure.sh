#!/bin/sh
# 守りの有無と、客のやり直し方を変えて、3回ずつ測る。全部で20分ほど（捨てた回の測り直しは別）。
# 最初から測り直すときは results/measure-env.txt を消す
# このフォルダで docker compose up -d --build --wait した後に実行する
# 量は BASE と SPIKE で変える（SPIKE は、この PC の限界の約1.5倍にする）
K6="${K6:-k6}"
PROJECT=overload
. scripts/guard.sh
mkdir -p results

run() { # run <名前> <LIMIT> <CONNECT_TIMEOUT> <STATEMENT_TIMEOUT> <CLIENT> <round>
  name="$1-$6"
  export LIMIT="$2" PG_CONNECT_TIMEOUT_MS="$3" STATEMENT_TIMEOUT_MS="$4"
  # すでに基準内で測れた回は飛ばす（途中で止めても、続きから測れる）
  grep -q "^$name " results/measure-env.txt 2>/dev/null && return
  for try in $(seq 1 20); do
    wait_quiet
    docker compose up -d --wait 2>/dev/null
    # 前の試験でたまった問い合わせを持ち越さないように、両方を起動し直す
    docker compose restart db app 2>/dev/null
    docker compose up -d --wait 2>/dev/null
    # DB のメモリに表を読み込む
    docker compose exec -T db psql -U shop -qAt -c 'SELECT count(price) FROM products' >/dev/null
    sleep 3
    # 急増の半ばの、各コンテナの CPU
    (sleep 18 && docker stats --no-stream --format '{{.Name}} {{.CPUPerc}}' |
      grep "^$PROJECT-" >"results/$name.cpu") &
    cpu=$!
    printf '%s: ' "$name"
    ok=0
    guarded "$name" "$K6" run --quiet --log-output=none -e CLIENT="$5" -e OUT="results/$name.json" k6/spike.js 2>/dev/null || ok=1
    wait "$cpu"
    [ "$ok" = 0 ] && return
    # 捨てた回の結果は、集計に混ざらないように消す
    rm -f "results/$name.json"
    sleep 30
  done
  echo "give up: $name"
}

for round in ${ROUNDS:-1 2 3}; do
  run noretry 0 0 0 none "$round"
  run immediate 0 0 0 immediate "$round"
  run backoff 0 0 0 backoff "$round"
  run limit-immediate 20 400 500 immediate "$round"
  run limit-backoff 20 400 500 backoff "$round"
done
