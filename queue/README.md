# queue（第13章）

注文の後の確認メールを、返事の前に送る版と、キュー（PostgreSQL の表）に入れる版を比べます。実際のメールは送らず、表に記録するだけです。

```bash
docker compose up -d --build --wait
k6 run -e RATE=20 k6/orders.js
sh scripts/crash.sh   # ワーカーを途中で止めて、2通になる条件を確かめる
docker compose down -v
```

| ファイル               | 内容                                                              |
| ---------------------- | ----------------------------------------------------------------- |
| `scripts/measure.sh`   | 同期とキュー、滞留を3回ずつ測る                                   |
| `data/queue.json`      | 同期とキューの応答時間と、直後に残った仕事（3回分の中央の値と幅） |
| `data/backlog.csv`     | 待っている件数の時系列（3回の中央の値）                           |
| `data/crash.txt`       | `scripts/crash.sh` の出力                                         |
| `data/measure-env.txt` | 各回の間の、ほかのコンテナとホストの CPU の最大値                 |
| `terraform/`           | SQS、DLQ、アラーム（デプロイはしていない）                        |

捨てた回と、その基準の経緯は `data/measure-env.txt` の先頭にあります。
