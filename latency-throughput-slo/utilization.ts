// 応答時間が、処理時間の何倍になるかを計算する（実測ではなくモデルの値）

// 窓口が1つ（M/M/1）
const oneServer = (utilization: number) => 1 / (1 - utilization)

// 窓口が c 個で、行列は1つ（M/M/c）。待つ確率は Erlang C の式で求める
const manyServers = (utilization: number, c: number) => {
  const load = c * utilization
  let term = 1 // load^k / k!
  let sum = 0
  for (let k = 0; k < c; k++) {
    sum += term
    term *= load / (k + 1)
  }
  const last = term / (1 - utilization)
  const waitProbability = last / (sum + last)
  return 1 + waitProbability / (c * (1 - utilization))
}

console.log('使用率 | 窓口1つ | 窓口4つ')
for (const u of [0.5, 0.8, 0.9, 0.95, 0.99]) {
  const one = oneServer(u).toFixed(1)
  const four = manyServers(u, 4).toFixed(1)
  console.log(`${String(Math.round(u * 100)).padStart(4)}%  | ${one.padStart(5)}倍 | ${four.padStart(5)}倍`)
}
