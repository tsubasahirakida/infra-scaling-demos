# scale-up（第6章）

アプリの CPU の上限とプロセス数を変えて、毎秒返せる件数を比べます。

```bash
docker compose up -d --build --wait
sh scripts/parallelism.sh              # os.availableParallelism() の値
k6 run -e TARGET=similar -e RATE=600 k6/capacity.js

# 大きくする（CPU 2つ分、2プロセス）
APP_CPUS=2.0 APP_CPUSET=1,2 WEB_CONCURRENCY=2 docker compose up -d --wait
k6 run -e TARGET=similar -e RATE=600 k6/capacity.js

sh scripts/measure.sh                  # 7通りを3回ずつ（15分ほど）
node scripts/capacity.ts data/capacity.json
docker compose down -v
```

Docker に割り当てた CPU が4つある前提です（DB がコア0、アプリがコア1と2）。

| 記録                   | 内容                                         |
| ---------------------- | -------------------------------------------- |
| `data/capacity.json`   | 条件ごとの、返した件数、失敗の割合、CPU の % |
| `data/k6-cpu.txt`      | 商品一覧の試験中の k6 の CPU %               |
| `data/parallelism.txt` | `scripts/parallelism.sh` の出力              |
| `data/processes.txt`   | 1プロセスと2プロセスの、メモリと DB の接続   |
