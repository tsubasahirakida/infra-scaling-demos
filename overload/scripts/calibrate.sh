#!/bin/sh
# 守りなしの限界を、8人と20人で3回ずつ測る。捨てる基準は measure.sh と同じ
# このフォルダで docker compose up -d --build --wait した後に実行する
K6="${K6:-k6}"
PROJECT=overload
. scripts/guard.sh
mkdir -p results

for round in 1 2 3; do
  for vus in 8 20; do
    for try in $(seq 1 10); do
      wait_quiet
      printf 'calib-%s-%s: ' "$vus" "$round" | tee -a results/calibration.txt
      if guarded "calib-$vus-$round" "$K6" run --quiet -e VUS="$vus" k6/calib.js >results/calib.out; then
        tee -a results/calibration.txt <results/calib.out
        break
      fi
      echo '捨てた' | tee -a results/calibration.txt
      sleep 20
    done
  done
done
