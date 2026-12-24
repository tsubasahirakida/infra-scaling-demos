# load-balancer（第8章）

nginx の後ろの2台のうち1台を、負荷をかけたまま止めて起動し直し、失敗する数を比べます。

```bash
docker compose up -d --build --wait
SHUTDOWN=immediate docker compose up -d --wait
sh scripts/replace.sh results/immediate.json            # すぐ終了する
SHUTDOWN=graceful docker compose up -d --wait
sh scripts/replace.sh results/graceful.json             # 順に止める
DEREGISTER=1 sh scripts/replace.sh results/deregister.json  # 先に振り分けから外す
sh scripts/measure.sh                                   # 5通りを3回ずつ（13分ほど）
node scripts/summarize.ts data/shutdown.json
docker compose down -v
```

k6 の場所を指定するときは `K6=/path/to/k6` を付けます。

| 記録                 | 内容                                        |
| -------------------- | ------------------------------------------- |
| `data/shutdown.json` | 止め方ごとの、3回分の失敗の数とやり直しの数 |

`terraform/` は ALB の振り分け先の書き方の確認用です（`terraform fmt -check` と `validate`）。AWS には作っていません。
