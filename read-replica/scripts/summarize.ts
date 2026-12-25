// results/ の記録を、条件ごとに中央・最小・最大にまとめる
// 使い方: node scripts/summarize.ts data/ranking.json
import { readFileSync, writeFileSync } from 'node:fs'

type Run = {
  perSecond: number
  failedRate: number
  p95: number
  dropped: number
}

const CONDITIONS = ['primary-max', 'split-max', 'primary-rate', 'split-rate']

const round = (value: number) => Math.round(value * 10) / 10
const spread = (values: number[]) => ({
  median: round([...values].sort((a, b) => a - b)[1] ?? 0),
  min: round(Math.min(...values)),
  max: round(Math.max(...values)),
})

const [output] = process.argv.slice(2)
if (!output) throw new Error('usage: node scripts/summarize.ts <output>')

const result = CONDITIONS.map((condition) => {
  const runs = [1, 2, 3].map(
    (n) =>
      JSON.parse(readFileSync(`results/${condition}-${n}.json`, 'utf8')) as Run,
  )
  return {
    condition,
    perSecond: spread(runs.map((r) => r.perSecond)),
    failedPercent: spread(runs.map((r) => r.failedRate * 100)),
    p95: spread(runs.map((r) => r.p95)),
    dropped: spread(runs.map((r) => r.dropped)),
  }
})

writeFileSync(output, `${JSON.stringify(result, null, 2)}\n`)
console.log(JSON.stringify(result))
