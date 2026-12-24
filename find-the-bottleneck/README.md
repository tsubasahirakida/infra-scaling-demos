# find-the-bottleneck（第4章）

負荷をかけたまま、詰まりを調べます。負荷は、このデモにだけかけてください。

```bash
docker compose up -d --build --wait
k6 run k6/load.js                      # 商品一覧
k6 run -e TARGET=similar k6/load.js    # 似た商品
# 別のターミナルで
docker stats --no-stream
docker compose logs app --tail 3
docker compose exec -T db psql -U shop < sql/activity.sql
docker compose exec -T db psql -U shop < sql/statements.sql
docker compose down -v
```

グラフを作るときは、`mkdir -p results` をしてから、負荷をかけている間に `sh scripts/cpu.sh results/cpu-list-1.csv`（似た商品は `cpu-similar-1.csv`）で CPU を記録し、`node scripts/chart.ts results results/cpu.json results/cpu.svg` を実行します。`data/cpu.json` は、手元の3回分の集計です。
