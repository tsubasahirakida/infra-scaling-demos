# load-test-with-k6（第3章）

商品一覧に負荷をかけて、目標に合格するかと、限界を調べます。負荷は、このデモにだけかけてください。

```bash
docker compose up -d --build --wait
k6 run k6/smoke.js    # 動作確認
k6 run k6/target.js   # 目標の試験（毎秒100件）
k6 run k6/closed.js   # 人数を決める方式との比較
mkdir -p results
k6 run --out json=results/limit-1.json k6/limit.js
node scripts/summarize.ts results/limit.json results/limit-1.json
docker compose down -v
```

`data/limit.json` は限界を探す試験の3回分の集計、`data/target.txt` と `data/closed.txt` は目標の試験と人数を決める方式の3回分の結果です。`npm run format:check`、`npm run lint`、`npm run typecheck`、`npm test` で確認できます。

## CPU のコアを固定している理由

`cpus` は使える CPU の量の上限で、どのコアで動くかは固定しません。`scripts/pgbench.sh` は、一覧の SQL を pgbench で流し、固定した場合と `cpus` だけの場合を3回ずつ比べます（終わると固定した状態に戻します）。

```bash
docker compose up -d --wait
sh scripts/pgbench.sh | tee data/pgbench.txt
```

手元の結果（`data/pgbench.txt`、1秒あたりの実行数）は次のとおりです。原因までは調べていません。

| 割り当て                     | 同時に1本 | 同時に10本 |
| ---------------------------- | --------- | ---------- |
| `cpus: 1.0` と `cpuset: '0'` | 約51      | 約51       |
| `cpus: 1.0` だけ             | 約50      | 約20       |
