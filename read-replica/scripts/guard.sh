# measure.sh から読み込む。負荷の間の PC の様子を3秒ごとに記録して、ほかの作業が重なった回を捨てる
# 捨てる基準：ほかのコンテナの CPU の合計が30%超、または、ホストのほかの処理の合計が500%超（8コアで800%）
OTHERS_LIMIT=30
HOST_LIMIT=500

# 1行に「ほかのコンテナの合計 ホストのほかの処理の合計」を出す
sample() {
  others=$(docker stats --no-stream --format '{{.Name}} {{.CPUPerc}}' |
    awk -v own="$PROJECT-" 'index($1, own) != 1 { sub("%", "", $2); s += $2 } END { printf "%d", s }')
  # コンテナを動かす仮想マシンと k6 は、この計測の分なので数えない
  host=$(ps -A -o %cpu=,comm= |
    awk '!/Virtualization.VirtualMachine/ && !/k6$/ { s += $1 } END { printf "%d", s }')
  echo "$others $host"
}

# ほかの作業が落ち着くまで待つ（捨てる基準を超えている間は始めない）
wait_quiet() {
  while :; do
    now=$(sample)
    [ "${now% *}" -le "$OTHERS_LIMIT" ] && [ "${now#* }" -le "$HOST_LIMIT" ] && return
    sleep 10
  done
}

# guarded <名前> <コマンド...> ：負荷をかけるコマンドを実行する。基準を超えた回なら 1 を返す
guarded() {
  label=$1
  shift
  : >"results/$label.load"
  (while :; do
    sample >>"results/$label.load"
    sleep 3
  done) &
  sampler=$!
  "$@"
  kill "$sampler"
  wait "$sampler" 2>/dev/null
  max=$(awk '{ if ($1 > a) a = $1; if ($2 > b) b = $2 } END { printf "%d %d", a, b }' "results/$label.load")
  others_max=${max% *}
  host_max=${max#* }
  line="$label others_max=$others_max% host_max=$host_max% $(date '+%H:%M:%S')"
  if [ "$others_max" -gt "$OTHERS_LIMIT" ] || [ "$host_max" -gt "$HOST_LIMIT" ]; then
    echo "discarded $line" | tee -a results/measure-env.txt
    return 1
  fi
  echo "$line" >>results/measure-env.txt
}
