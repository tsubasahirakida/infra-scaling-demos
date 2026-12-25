# read-replica（第14章）

PostgreSQL の primary とレプリカを起動して、読み取りを分けた効果と、書いた直後の値が見えないことを確かめます。

```bash
docker compose up -d --build --wait
k6 run k6/ranking.js
docker compose exec -T replica psql -U shop < sql/delay.sql
node scripts/read-after-write.ts
docker compose down -v
```

`sh scripts/measure.sh` で、章のグラフの条件を3回ずつ測ります。
