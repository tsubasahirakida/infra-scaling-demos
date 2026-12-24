# architecture-and-cost（第18章）

4つの構成（小、小・2AZ、中、大）の月額の計算と、Terraform です。AWS には接続しません。

```bash
npm ci
npm run cost    # 単価（data/prices.json）× 数量の表を出し、data/ に書く
npm run chart   # 図の SVG を ../figures/ に作る
npm test
```

単価は東京リージョンのオンデマンド料金を、2026-12-25 に AWS の価格一覧 API で確認したものです。通信量やログなどは含みません。

Terraform は書き方の確認用です。`apply` しないでください。

```bash
cd terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
terraform test   # プロバイダを偽物に差し替えて確かめる
```
