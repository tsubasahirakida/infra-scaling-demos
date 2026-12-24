# survive-az-failure（第17章）

AZ が1つ消えても足りる台数の計算と、2つの AZ に置く Terraform です。AWS には接続しません。

```bash
npm ci
npm run capacity   # 必要な台数ごとの表（計算値）
npm test
```

`src/pool.ts` は DB の切り替えを前提にしたプールの設定例で、型を確かめただけです。

Terraform は書き方の確認用です。`apply` しないでください。ALB、タスク定義、ルートテーブルは省いています。

```bash
cd terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
terraform test   # プロバイダを偽物に差し替えて確かめる
```
