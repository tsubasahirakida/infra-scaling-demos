# overload（第16章）

限界を超える量を短い間だけかけ、守りの有無とやり直し方で、壊れ方と戻り方がどう変わるかを見ます。

```bash
docker compose up -d --build --wait
k6 run -e CLIENT=immediate k6/spike.js
docker compose down -v
```

`sh scripts/measure.sh` で、全部の条件を3回ずつ測ります。

`sh scripts/calibrate.sh` で、守りなしの限界を測ります。ここで出た値から、`BASE` と `SPIKE` を決めます。測った記録と、回ごとの1秒ごとの数は `data/` にあります。
