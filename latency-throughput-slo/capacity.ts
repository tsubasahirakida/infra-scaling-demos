const requestsPerDay = 864_000
const peakFactor = 10 // 仮定。アクセス記録があれば実測した値にする
const successSlo = 0.999

const average = requestsPerDay / (24 * 60 * 60)
const peak = average * peakFactor
console.log(`平均の処理量: ${average} req/s`)
console.log(`ピーク      : ${peak} req/s`)

// リトルの法則：同時実行数 = 処理量 × 平均の応答時間
console.log('\n200 req/s のときの同時実行数')
for (const ms of [100, 500]) {
  console.log(`  応答時間 ${ms}ms: ${(200 * ms) / 1000}`)
}

// 成功率の目標から、30日で許される失敗の量を出す
const allowed = 1 - successSlo
console.log('\n30日で許される失敗（成功率 99.9%）')
console.log(`  全部止まる時間に直すと: ${(30 * 24 * 60 * allowed).toFixed(1)}分`)
console.log(`  件数にすると          : ${Math.round(requestsPerDay * 30 * allowed)}件`)
