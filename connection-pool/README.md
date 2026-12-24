# connection-pool（第9章）

アプリの台数とプールの大きさを変えて、DB の接続の数とエラーを見ます。

```bash
docker compose up -d --build --wait --scale app=4
k6 run k6/orders.js
docker compose down -v
```

`sh scripts/measure.sh` で、章の表の全部の条件を3回ずつ測ります。
