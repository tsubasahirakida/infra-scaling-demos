# fix-sql-first（第5章）

インデックスを付ける前と後を、同じ負荷で比べます。アプリの N+1 は直した版です（直す前は前の章のフォルダ）。

```bash
docker compose up -d --build --wait
docker compose exec -T db psql -U shop < sql/explain.sql       # 実行計画を3通りで比べる
docker compose exec -T db psql -U shop < sql/insert-cost.sql   # 書き込みの費用
docker compose exec -T db psql -U shop < sql/index.sql         # インデックスを付ける
k6 run k6/target.js
docker compose down -v
```

| 記録                                  | 内容                                                  |
| ------------------------------------- | ----------------------------------------------------- |
| `data/before.json`、`data/after.json` | 限界を探す試験の、直す前と後の3回分の集計             |
| `data/explain.txt`                    | `sql/explain.sql` の出力                              |
| `data/insert-cost.txt`                | `sql/insert-cost.sql` を3回実行した出力（時間と容量） |
| `data/table-size.txt`                 | `products`（60万行）の表の大きさ                      |

`sh scripts/sql-records.sh` で、`data/` の下の3つの `.txt` を作り直せます。
