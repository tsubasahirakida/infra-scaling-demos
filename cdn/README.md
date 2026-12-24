# cdn（第12章）

nginx の `proxy_cache` を CDN の代わりにして、当たる回数と、他人の内容が見える設定を確かめます。CloudFront の動きそのものではありません。負荷はかけません。

```bash
npm ci
docker compose up -d --build --wait
npm run check     # 設定を切り替えながら確かめ、終わったら片付ける
docker compose down -v
```

`npm run check` の出力の例は `data/check.txt` です。ログインは Cookie の名前を信じるだけの偽物です。

Terraform は書き方の確認用です。`apply` しないでください。

```bash
cd terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
terraform test   # プロバイダを偽物に差し替えて確かめる
```
