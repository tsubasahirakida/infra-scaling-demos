# auto-scaling（第10章）

台数の追いつき方を計算するシミュレーションと、ECS のオートスケールの Terraform です。AWS には接続しません。

```bash
npm ci
npm run simulate   # 条件を変えた表を出す（計算値で、実測ではない）
npm run chart      # グラフの SVG を ../figures/ に作る
npm test
```

Terraform は書き方の確認用です。`apply` しないでください。

```bash
cd terraform
terraform fmt -check -recursive
terraform init -backend=false
terraform validate
terraform test   # プロバイダを偽物に差し替えて確かめる
```
