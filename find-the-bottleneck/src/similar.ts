// 「似た商品」を、メモリ上の特徴の数値を比べて探す。
// DB を使わず、アプリの CPU を使う処理の例
const PRODUCTS = 20_000
const FEATURES = 32

// 起動のたびに同じ値になるように、番号から特徴を作る
const features = Float64Array.from(
  { length: PRODUCTS * FEATURES },
  (_, i) => Math.sin(i * 12.9898) % 1,
)

export function similarProducts(id: number, limit = 5): number[] {
  const base = ((id - 1) % PRODUCTS) * FEATURES
  const scores: { id: number; distance: number }[] = []
  for (let other = 0; other < PRODUCTS; other++) {
    const offset = other * FEATURES
    if (offset === base) continue
    let distance = 0
    for (let f = 0; f < FEATURES; f++) {
      distance += (features[base + f] - features[offset + f]) ** 2
    }
    scores.push({ id: other + 1, distance })
  }
  scores.sort((a, b) => a.distance - b.distance)
  return scores.slice(0, limit).map((s) => s.id)
}
