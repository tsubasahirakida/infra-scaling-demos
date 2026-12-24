const sortAsc = (values: number[]) => [...values].sort((a, b) => a - b)

const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

// 最近順位法：小さい順に並べて、(p% × 件数) 番目（端数は切り上げ）の値
const percentile = (values: number[], p: number) =>
  sortAsc(values)[Math.ceil((p * values.length) / 100) - 1]

const requests = (count: number, ms: number) => Array<number>(count).fill(ms)

const sample = [...requests(95, 100), ...requests(5, 3000)]
console.log('100件（95件が100ms、5件が3000ms）')
console.log(`  平均           : ${mean(sample)}ms`)
for (const p of [50, 95, 99]) {
  console.log(`  p${p}            : ${percentile(sample, p)}ms`)
}

console.log('\n遅い件数を変えたときの p99（全100件）')
for (const slow of [1, 2]) {
  const values = [...requests(100 - slow, 100), ...requests(slow, 3000)]
  console.log(`  遅いのが${slow}件: ${percentile(values, 99)}ms`)
}

const compare = (label: string, servers: number[][]) => {
  const each = servers.map((values) => percentile(values, 95))
  console.log(`\n${label}`)
  console.log(`  各台の p95      : ${each.join('ms, ')}ms`)
  console.log(`  p95 の平均      : ${Math.round(mean(each))}ms`)
  console.log(`  全リクエストの p95: ${percentile(servers.flat(), 95)}ms`)
}

const slowServer = (total: number) => [
  ...requests(total * 0.9, 100),
  ...requests(total * 0.1, 2000),
]

compare('遅い台に届くのが少ない場合', [requests(1000, 100), requests(1000, 100), slowServer(100)])
compare('遅い台に届くのが多い場合', [requests(100, 100), requests(100, 100), slowServer(2000)])
