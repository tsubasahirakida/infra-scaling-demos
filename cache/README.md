# cache（第11章）

Valkey の cache-aside で、売れ筋ランキング（`/ranking`）と商品一覧（`/products`）を比べます。

```bash
docker compose up -d --build --wait
k6 run k6/load.js
docker compose down -v
```

| 切り替え                        | 意味                                                       |
| ------------------------------- | ---------------------------------------------------------- |
| `CACHE=off` / `on` / `coalesce` | キャッシュなし / あり / あり＋作り直しをまとめる（初期値） |
| `LIST_CACHE=1`                  | 一覧もキャッシュする                                       |
| `TTL_MS`                        | 期限（初期値 10000）                                       |

| ファイル               | 内容                                             |
| ---------------------- | ------------------------------------------------ |
| `scripts/measure.sh`   | 9条件を3回ずつ測る（40分ほど）                   |
| `data/cache.json`      | 条件ごとの、3回の中央の値と幅                    |
| `data/timeline.json`   | 1回目の、1秒ごとの最大の応答時間と始めた集計の数 |
| `data/measure-env.txt` | 測定の間の、ほかの CPU の使用                    |

捨てた回と、その基準の経緯は `data/measure-env.txt` の先頭にあります。
