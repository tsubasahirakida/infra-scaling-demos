# stateless-app（第7章）

nginx の後ろにアプリを2台置き、セッションとファイルの置き場所で結果がどう変わるかを見ます。

```bash
docker compose up -d --build --wait        # 直す前：セッションは各台のメモリ
node scripts/check.ts session              # ログインして10回読む
node scripts/check.ts file                 # 保存して10回読む

SESSION_STORE=db docker compose up -d --wait   # 直した後：セッションは DB
node scripts/check.ts session
node scripts/stop-one.ts                   # 片方を止めても読めるか

docker compose down -v
```

ログインは名前を覚えるだけの簡易版で、本人の確認はしません。本物の認証には使わないでください。

- `data/check.txt`：上の実行結果
- `examples/presign.ts`：ブラウザから S3 へ直接送る URL を作る例。型の確認だけで、S3 には接続していません
